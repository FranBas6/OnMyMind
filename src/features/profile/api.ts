import { AUDIO_BUCKET } from '@/features/items/media/audios'
import { FILE_BUCKET } from '@/features/items/media/files'
import { removeAllPhotos } from '@/features/items/media/photoCleanup'
import { PHOTO_BUCKET, SIGNED_URL_SECONDS } from '@/features/items/media/photos'
import { supabase } from '@/lib/supabase/client'

import { exportDocument } from './data/export'
import { displayNameSchema, mergeSettings, parseSettings, type SettingsPatch } from './schemas'
import type { Profile } from './types'

const hasKey = (value: unknown, key: string) =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && key in value

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url, settings')
    .eq('id', userId)
    .single()
  if (error) throw error
  return {
    id: data.id,
    displayName: data.display_name,
    avatarUrl: data.avatar_url,
    settings: parseSettings(data.settings),
    themeStored: hasKey(data.settings, 'theme'),
  }
}

/**
 * Guarda un ajuste: lee `settings`, fusiona el cambio y lo escribe. Se lee justo antes para no
 * pisar lo que otro dispositivo haya guardado entretanto, y la fusión conserva claves que esta
 * versión no conoce. Las mutaciones de perfil van en fila, así que dos cambios seguidos no se
 * cruzan. (Con `jsonb || jsonb` en una RPC sería atómico; a escala de una persona basta así.)
 */
export async function updateSettings(userId: string, patch: SettingsPatch): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .select('settings')
    .eq('id', userId)
    .single()
  if (error) throw error
  const { error: updateError } = await supabase
    .from('profiles')
    .update({ settings: mergeSettings(data.settings, patch) })
    .eq('id', userId)
  if (updateError) throw updateError
}

export async function updateDisplayName(userId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayNameSchema.parse(name) })
    .eq('id', userId)
  if (error) throw error
}

/**
 * Tu enlace del Calendario del iPhone (3.7), o `null` si aún no tienes. Leerlo no crea nada: lo crea
 * `createCalendarToken` al abrir su hoja.
 */
export async function fetchCalendarToken(): Promise<string | null> {
  const { data, error } = await supabase.from('calendar_feeds').select('token').maybeSingle()
  if (error) throw error
  return data?.token ?? null
}

/** Tu enlace, o uno nuevo si no tenías. */
export async function createCalendarToken(): Promise<string> {
  const { data, error } = await supabase.rpc('calendar_token')
  if (error) throw error
  return data
}

/** «Cambiar enlace» (C4): uno nuevo; el anterior deja de funcionar ya. */
export async function rotateCalendarToken(): Promise<string> {
  const { data, error } = await supabase.rpc('rotate_calendar_token')
  if (error) throw error
  return data
}

/** PostgREST devuelve como mucho mil filas por petición: se piden de mil en mil, por `id`. */
const PAGE = 1000

async function allRows(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: Record<string, unknown>[] | null; error: Error | null }>,
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

/**
 * Todo lo tuyo, para el JSON de «Exportar mis datos» (diseño 18, P7): el perfil con sus ajustes,
 * las listas (también las archivadas), los ítems (con las sublistas y lo de dentro), sus fotos y
 * sus documentos, sus audios, las tiendas,
 * el histórico de precios y los avisos. RLS ya deja solo lo tuyo. Las suscripciones a avisos no:
 * son de cada navegador. Los archivos, como URLs firmadas de una semana. Tus listas ocultas (5.8),
 * solo con `withHidden` (desbloqueado): si no, ni se descargan.
 */
export async function fetchExport(
  userId: string,
  { withHidden = false }: { withHidden?: boolean } = {},
): Promise<ReturnType<typeof exportDocument>> {
  const hiddenIds = withHidden ? [] : await fetchHiddenIds()
  const [
    profile,
    lists,
    items,
    allLinks,
    allImages,
    allFiles,
    allAudios,
    allPrices,
    allReminders,
    allCompletions,
  ] = await Promise.all([
    allRows((from, to) => supabase.from('profiles').select('*').eq('id', userId).range(from, to)),
    allRows((from, to) => {
      const query = supabase.from('lists').select('*')
      return (hiddenIds.length > 0 ? query.not('id', 'in', `(${hiddenIds.join(',')})`) : query)
        .order('id')
        .range(from, to)
    }),
    allRows((from, to) => {
      const query = supabase.from('items').select('*')
      return (withHidden ? query : query.eq('in_hidden_list', false)).order('id').range(from, to)
    }),
    allRows((from, to) => supabase.from('item_links').select('*').order('id').range(from, to)),
    // Todas las fotos de cada cosa (4.5), no solo la primera.
    allRows((from, to) => supabase.from('item_images').select('*').order('id').range(from, to)),
    // Y sus documentos (6.2).
    allRows((from, to) => supabase.from('item_files').select('*').order('id').range(from, to)),
    // Y sus audios (plan 09).
    allRows((from, to) => supabase.from('item_audios').select('*').order('id').range(from, to)),
    allRows((from, to) => supabase.from('item_prices').select('*').order('id').range(from, to)),
    allRows((from, to) => supabase.from('reminders').select('*').order('id').range(from, to)),
    // Las veces hechas de lo que se repite (3.6): hecho no es borrado.
    allRows((from, to) =>
      supabase.from('item_completions').select('*').order('id').range(from, to),
    ),
  ])
  // Lo de cada ítem, solo de los que salen.
  const kept = new Set(items.map((item) => item.id))
  const ofKept = (rows: Record<string, unknown>[]) => rows.filter((row) => kept.has(row.item_id))
  const itemLinks = ofKept(allLinks)
  const itemImages = ofKept(allImages)
  const itemFiles = ofKept(allFiles)
  const itemAudios = ofKept(allAudios)
  const itemPrices = ofKept(allPrices)
  const reminders = ofKept(allReminders)
  const itemCompletions = ofKept(allCompletions)
  const paths = [
    ...new Set(
      [...items.map((item) => item.image_path), ...itemImages.map((image) => image.path)].filter(
        (path) => typeof path === 'string',
      ),
    ),
  ]
  const photoUrls = await signAll(PHOTO_BUCKET, paths)
  const fileUrls = await signAll(
    FILE_BUCKET,
    itemFiles.flatMap((file) => (typeof file.path === 'string' ? [file.path] : [])),
  )
  const audioUrls = await signAll(
    AUDIO_BUCKET,
    itemAudios.flatMap((audio) => (typeof audio.path === 'string' ? [audio.path] : [])),
  )
  return exportDocument(
    {
      profile: profile[0] ?? null,
      lists,
      items,
      itemLinks,
      itemImages,
      itemFiles,
      itemAudios,
      itemPrices,
      reminders,
      itemCompletions,
    },
    photoUrls,
    new Date(),
    fileUrls,
    audioUrls,
  )
}

/** Enlaces firmados de una semana para unos archivos de un bucket, de cien en cien. */
async function signAll(bucket: string, paths: readonly string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  for (let start = 0; start < paths.length; start += 100) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrls(paths.slice(start, start + 100), SIGNED_URL_SECONDS)
    if (error) throw error
    for (const entry of data) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl)
    }
  }
  return urls
}

/** Cuáles has ocultado (solo los ids). */
async function fetchHiddenIds(): Promise<string[]> {
  const { data, error } = await supabase.from('hidden_lists').select('list_id')
  if (error) throw error
  return data.map((row) => row.list_id)
}

export interface AccountCounts {
  /** Tus listas, sin «En mente» (también las archivadas). No cuentan las compartidas contigo. */
  lists: number
  /** Lo que hay dentro, sin contar las sublistas. */
  items: number
}

/**
 * Lo que se borra con la cuenta, para decirlo en la confirmación (diseño 18, P9). Solo lo tuyo: las
 * listas compartidas contigo no se borran (3.3), y RLS las dejaría contar si no se filtra.
 */
export async function fetchAccountCounts(userId: string): Promise<AccountCounts> {
  const [lists, items] = await Promise.all([
    supabase
      .from('lists')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', userId)
      .neq('kind', 'inbox'),
    supabase
      .from('items')
      .select('id, list:lists!items_list_id_fkey!inner(owner_id)', { count: 'exact', head: true })
      .eq('list.owner_id', userId)
      .neq('kind', 'sublist'),
  ])
  if (lists.error) throw lists.error
  if (items.error) throw items.error
  return { lists: lists.count ?? 0, items: items.count ?? 0 }
}

/**
 * Borra la cuenta (08 B.11): primero las fotos, con la API de Storage, que es la única que puede;
 * después `delete_own_account`, que borra tu usuario y las cascadas hacen el resto. Si quedara una
 * foto, la base no sigue: así no queda ningún archivo sin dueño.
 */
export async function deleteAccount(): Promise<void> {
  await removeAllPhotos()
  const { error } = await supabase.rpc('delete_own_account')
  if (error) throw error
}
