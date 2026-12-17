import { onlineManager, type QueryClient } from '@tanstack/react-query'
import { createStore, del, set, values } from 'idb-keyval'

import { isNetworkError } from '@/lib/query/errors'
import { ITEM_MUTATION_KEY } from '@/lib/query/mutations'

import type { Item, ItemAudio } from '../types'
import {
  AudioSpaceError,
  audioPath,
  currentUserId,
  deleteAudio,
  insertAudios,
  itemExists,
  uploadAudio,
} from './audios'

/**
 * La bandeja de salida de los audios (plan 09): lo grabado se guarda en este aparato (IndexedDB)
 * antes que nada y se sube después, así que no se pierde sin conexión, ni cerrando la app a mitad.
 *
 * No va en la cola de cambios: de esa solo se guarda lo que está en pausa, y una subida en vuelo
 * se perdería al cerrar. Aquí cada audio se queda hasta que está arriba, y repetir la subida no
 * hace nada. Espera a que la cola de ítems esté vacía: su nota tiene que llegar antes.
 *
 * Es de cada cuenta: al cerrar sesión, lo que faltara se queda y sale cuando esa cuenta vuelve.
 */
export interface PendingAudio {
  audio: ItemAudio
  itemId: string
  userId: string
  data: ArrayBuffer
  /** `error`: no se pudo, y hay que reintentarlo a mano o al volver a abrir. `full`: sin espacio. */
  status: 'waiting' | 'uploading' | 'error' | 'full'
}

/** Con la nota borrada (o nunca creada), cuánto se guarda su audio por si se deshace. */
const FORGET_MS = 24 * 60 * 60 * 1000
const RETRY_MS = 30_000

let database: ReturnType<typeof createStore> | undefined
const store = () => (database ??= createStore('onmymind-audios', 'outbox'))

let pending: readonly PendingAudio[] = []
const listeners = new Set<() => void>()
const urls = new Map<string, string>()
const blobs = new Map<string, Blob>()

function publish(next: readonly PendingAudio[]) {
  pending = next
  for (const listener of listeners) listener()
}

export function subscribeOutbox(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const outboxSnapshot = () => pending

/**
 * Para escucharlo sin red: la dirección de lo que está en el aparato. Lo ya subido la conserva hasta
 * cerrar la app, así que no deja de sonar, ni se baja, lo que se acaba de grabar.
 */
export function localAudioUrl(entry: PendingAudio): string {
  const known = urls.get(entry.audio.id)
  if (known) return known
  const blob = new Blob([entry.data], { type: entry.audio.mime })
  const url = URL.createObjectURL(blob)
  blobs.set(entry.audio.id, blob)
  urls.set(entry.audio.id, url)
  return url
}

export const knownAudioUrl = (id: string) => urls.get(id)
export const knownAudioBlob = (id: string) => blobs.get(id)

const setStatus = (id: string, status: PendingAudio['status']) => {
  publish(pending.map((entry) => (entry.audio.id === id ? { ...entry, status } : entry)))
}

/** Guardar en el aparato puede fallar (navegación privada, disco lleno): se sube igual. */
async function keep(entry: PendingAudio) {
  try {
    await set(entry.audio.id, { ...entry, status: 'waiting' } satisfies PendingAudio, store())
  } catch {
    // Queda en memoria hasta que se suba.
  }
}

async function forget(id: string) {
  publish(pending.filter((entry) => entry.audio.id !== id))
  try {
    await del(id, store())
  } catch {
    // Igual que arriba.
  }
}

/** Añade uno recién grabado: se ve al momento y sale en cuanto puede. */
export async function addToOutbox(
  queryClient: QueryClient,
  itemId: string,
  audio: ItemAudio,
  data: ArrayBuffer,
): Promise<void> {
  const entry: PendingAudio = { audio, itemId, userId: '', data, status: 'waiting' }
  localAudioUrl(entry)
  publish([...pending, entry])
  const userId = await currentUserId()
  // Deshecho mientras tanto.
  if (!pending.some((other) => other.audio.id === audio.id)) return
  const owned: PendingAudio = {
    ...entry,
    userId: userId ?? '',
    audio: { ...audio, createdBy: userId ?? '' },
  }
  publish(pending.map((other) => (other.audio.id === audio.id ? owned : other)))
  await keep(owned)
  void sendOutbox(queryClient)
}

/** «Deshacer» al guardar: los de esa nota ya no se suben. */
export async function dropFromOutbox(itemId: string): Promise<void> {
  const mine = pending.filter((entry) => entry.itemId === itemId)
  await Promise.all(mine.map((entry) => forget(entry.audio.id)))
}

/**
 * Quita uno que aún no se ha subido. Devuelve lo que había, para deshacerlo, o `null` si ya no
 * estaba aquí.
 */
export async function takeFromOutbox(id: string): Promise<PendingAudio | null> {
  const entry = pending.find((other) => other.audio.id === id)
  if (!entry) return null
  await forget(id)
  return entry
}

/** «Reintentar», y al volver a abrir la app. */
export function retryOutbox(queryClient: QueryClient, id: string): void {
  setStatus(id, 'waiting')
  void sendOutbox(queryClient)
}

const itemsPending = (queryClient: QueryClient) =>
  queryClient.getMutationCache().findAll({ mutationKey: ITEM_MUTATION_KEY, status: 'pending' })
    .length > 0

let sending = false
let retry: ReturnType<typeof setTimeout> | undefined

/** Sube lo que se pueda, de uno en uno. Llamarla de más no hace nada. */
export async function sendOutbox(queryClient: QueryClient): Promise<void> {
  if (sending || !onlineManager.isOnline() || itemsPending(queryClient)) return
  sending = true
  const tried = new Set<string>()
  try {
    for (;;) {
      const next = pending.find(
        (entry) => entry.status === 'waiting' && entry.userId !== '' && !tried.has(entry.audio.id),
      )
      if (!next) break
      tried.add(next.audio.id)
      await send(queryClient, next)
    }
  } finally {
    sending = false
  }
}

async function send(queryClient: QueryClient, entry: PendingAudio) {
  const { id } = entry.audio
  setStatus(id, 'uploading')
  try {
    if (!(await itemExists(entry.itemId))) {
      if (Date.now() - entry.audio.recordedAt.getTime() > FORGET_MS) await forget(id)
      else setStatus(id, 'waiting')
      return
    }
    const audio = { ...entry.audio, path: audioPath(entry.userId, entry.itemId, entry.audio) }
    await uploadAudio(audio.path, entry.data, audio.mime)
    await insertAudios([{ ...audio, itemId: entry.itemId }])
    // Deshecho mientras subía: se quita, y el archivo lo recoge la limpieza de huérfanos.
    if (!pending.some((other) => other.audio.id === id)) {
      await deleteAudio(id)
      return
    }
    addToCache(queryClient, entry.itemId, audio)
    await forget(id)
    void queryClient.invalidateQueries({ queryKey: ['items'] })
  } catch (error) {
    if (error instanceof AudioSpaceError) setStatus(id, 'full')
    else if (isNetworkError(error) || !onlineManager.isOnline()) {
      setStatus(id, 'waiting')
      clearTimeout(retry)
      retry = setTimeout(() => void sendOutbox(queryClient), RETRY_MS)
    } else setStatus(id, 'error')
  }
}

/** El audio pasa de la bandeja a su cosa sin esperar a la siguiente consulta: la fila no parpadea. */
function addToCache(queryClient: QueryClient, itemId: string, audio: ItemAudio) {
  queryClient.setQueriesData<unknown>({ queryKey: ['items'] }, (data: unknown) =>
    Array.isArray(data)
      ? (data as Item[]).map((item) =>
          item.id === itemId
            ? {
                ...item,
                audios: [...(item.audios ?? []).filter((other) => other.id !== audio.id), audio],
              }
            : item,
        )
      : data,
  )
}

/**
 * Al entrar en la app: recupera lo que quedó sin subir de esta cuenta y lo envía, ahora y cada vez
 * que vuelve la red, vuelve la app o se vacía la cola de ítems.
 */
export function startOutbox(queryClient: QueryClient): () => void {
  let stopped = false
  const isStopped = () => stopped
  const send = () => void sendOutbox(queryClient)
  void (async () => {
    try {
      const saved = await values<PendingAudio>(store())
      if (saved.length === 0) return
      const userId = await currentUserId()
      if (isStopped()) return
      const known = new Set(pending.map((entry) => entry.audio.id))
      publish([
        ...saved.filter((entry) => entry.userId === userId && !known.has(entry.audio.id)),
        ...pending,
      ])
      send()
    } catch {
      // Sin IndexedDB no hay nada que recuperar.
    }
  })()
  const onVisible = () => {
    if (document.visibilityState === 'visible') send()
  }
  const unsubscribeOnline = onlineManager.subscribe(send)
  const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
    if (pending.length > 0 && event.type === 'updated' && !itemsPending(queryClient)) send()
  })
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    stopped = true
    clearTimeout(retry)
    unsubscribeOnline()
    unsubscribeMutations()
    document.removeEventListener('visibilitychange', onVisible)
    publish([])
  }
}
