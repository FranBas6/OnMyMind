import { format } from 'date-fns'

import { supabase } from '@/lib/supabase/client'

import type { ItemAudio } from '../types'

/** Bucket privado de los audios (plan 09, migración `item_audios`): hasta 5 por cosa, de 5 minutos. */
export const AUDIO_BUCKET = 'item-audios'
/** Cuántos puede tener una cosa (lo impide `item_audios_limit`). */
export const MAX_AUDIOS = 5
/** Lo que dura el enlace para escucharlo, y lo que la caché lo da por bueno (un día menos). */
const AUDIO_URL_SECONDS = 7 * 24 * 60 * 60
export const AUDIO_URL_STALE_MS = (AUDIO_URL_SECONDS - 24 * 60 * 60) * 1000

const VOICE_NOTE = 'Nota de voz · '

/** Cómo se llama una nota que solo es un audio (diseño 32): «Nota de voz · 17 dic, 10:40». */
export function voiceNoteTitle(date: Date): string {
  return `${VOICE_NOTE}${format(date, 'd MMM, HH:mm')}`
}

/** Si aún lleva ese nombre: ya dice la hora, así que su fila no añade «hace 5 min». */
export const isVoiceNoteTitle = (title: string) => title.startsWith(VOICE_NOTE)

const EXTENSIONS: Record<string, string> = {
  'audio/mp4': 'm4a',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
}

/** Cómo se llama al guardarlo fuera de la app: «Nota de voz - 17 dic, 10-40.m4a». */
export function audioFileName(title: string, mime: string): string {
  const clean = title
    .replace(/ · /g, ' - ')
    .replace(/[\\/:*?"<>|\n]+/g, '-')
    .trim()
    .slice(0, 80)
  return `${clean || 'Audio'}.${EXTENSIONS[mime] ?? 'webm'}`
}

/** `{user}/{item}/{audio}.{ext}`: la carpeta del usuario es la que exige el bucket. */
export function audioPath(userId: string, itemId: string, audio: { id: string; mime: string }) {
  return `${userId}/${itemId}/${audio.id}.${EXTENSIONS[audio.mime] ?? 'webm'}`
}

/** No caben más audios: los 50 MB de cada persona están llenos. */
export class AudioSpaceError extends Error {
  constructor() {
    super('No queda espacio para más audios')
    this.name = 'AudioSpaceError'
  }
}

/**
 * Sube un audio. Repetirlo no falla: si la app se cerró justo después de subirlo, el archivo ya
 * está. Storage contesta lo mismo (403) sin permiso que sin espacio, así que se pregunta cuánto hay.
 */
export async function uploadAudio(path: string, data: ArrayBuffer, mime: string): Promise<void> {
  const { error } = await supabase.storage
    .from(AUDIO_BUCKET)
    .upload(path, new Blob([data], { type: mime }), { contentType: mime })
  if (!error) return
  const code = 'statusCode' in error ? String(error.statusCode) : ''
  if (code === '409') return
  if (code === '403') {
    const space = await supabase.rpc('audio_space').maybeSingle()
    if (space.data && space.data.used_bytes >= space.data.max_bytes) throw new AudioSpaceError()
  }
  throw error
}

/** Añade las filas de unos audios ya subidos. Idempotente, como `insertFiles`. */
export async function insertAudios(
  audios: readonly (ItemAudio & { itemId: string })[],
): Promise<void> {
  const { error } = await supabase.from('item_audios').upsert(
    audios.map((audio) => ({
      id: audio.id,
      item_id: audio.itemId,
      created_by: audio.createdBy,
      path: audio.path,
      mime: audio.mime,
      size_bytes: audio.sizeBytes,
      duration_ms: audio.durationMs,
      peaks: audio.peaks,
      recorded_at: audio.recordedAt.toISOString(),
      position: audio.position,
    })),
    { onConflict: 'id', ignoreDuplicates: true },
  )
  if (error) throw error
}

/** Quita un audio. Su archivo lo borra después la limpieza de huérfanos. */
export async function deleteAudio(audioId: string): Promise<void> {
  const { error } = await supabase.from('item_audios').delete().eq('id', audioId)
  if (error) throw error
}

/** Si la cosa existe (y la ves): un audio no se sube hasta que su nota ha llegado. */
export async function itemExists(itemId: string): Promise<boolean> {
  const { data, error } = await supabase.from('items').select('id').eq('id', itemId).maybeSingle()
  if (error) throw error
  return data !== null
}

/** El enlace firmado para escuchar uno. */
export async function signedAudioUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(AUDIO_BUCKET)
    .createSignedUrl(path, AUDIO_URL_SECONDS)
  if (error) throw error
  return data.signedUrl
}

/** Quién tiene la sesión: la carpeta de sus audios. */
export async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

/** Un audio de otra cosa que se copia al duplicar su lista (lo que devuelve `duplicate_list`). */
export type CopiedAudio = Omit<ItemAudio, 'id' | 'createdBy'> & { itemId: string }

/** Copia un audio para la cosa nueva, como `copyItemFile`: el archivo a tu carpeta y su fila. */
export async function copyItemAudio(source: CopiedAudio): Promise<void> {
  const createdBy = await currentUserId()
  if (!createdBy) throw new Error('Sin sesión')
  const id = crypto.randomUUID()
  const path = audioPath(createdBy, source.itemId, { id, mime: source.mime })
  const { error } = await supabase.storage.from(AUDIO_BUCKET).copy(source.path, path)
  if (error) throw error
  await insertAudios([{ ...source, id, path, createdBy }])
}
