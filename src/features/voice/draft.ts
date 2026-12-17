import { createStore, delMany, entries, set } from 'idb-keyval'

import type { Recording } from './recorder'

/**
 * Lo que se está grabando, en el aparato y a trozos (plan 09): si el móvil mata la app o se acaba la
 * batería a mitad, lo dicho hasta ahí se recupera al volver a abrir. Al terminar bien, se borra.
 *
 * Mientras se graba se tiene un candado (Web Locks), que el navegador suelta si la página muere: así
 * otra pestaña abierta no «recupera» una grabación que sigue en marcha.
 */
interface DraftInfo {
  owner: string
  mime: string
  recordedAt: Date
  durationMs: number
  peaks: number[]
}

/** Más viejo que esto no se recupera: se borra. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
/** Por debajo no hay nada que oír. */
const MIN_DURATION_MS = 1000

let database: ReturnType<typeof createStore> | undefined
const store = () => (database ??= createStore('onmymind-grabacion', 'trozos'))
const lockName = (id: string) => `onmymind-grabacion-${id}`
// Los sitios de un borrador: `id/info` y `id/000001`, que salen en orden.
const infoKey = (id: string) => `${id}/info`
const chunkKey = (id: string, index: number) => `${id}/${String(index).padStart(6, '0')}`

export interface Draft {
  add: (chunk: Blob, info: Omit<DraftInfo, 'owner'>) => void
  /** Ya está guardada (o descartada): se borra. */
  end: () => Promise<void>
}

export function startDraft(owner: string): Draft {
  const id = crypto.randomUUID()
  const keys = [infoKey(id)]
  let release: () => void = () => undefined
  // Sin candados no se puede saber si sigue en marcha: no se guarda a trozos.
  const locks = (navigator as { locks?: LockManager }).locks
  void locks
    ?.request(
      lockName(id),
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    .catch(() => undefined)
  // En fila: un trozo no adelanta a otro, ni a borrarlo todo.
  let queue: Promise<unknown> = Promise.resolve()
  const then = (work: () => Promise<unknown>) => {
    queue = queue.then(work).catch(() => undefined)
    return queue
  }
  let count = 0
  return {
    add: (chunk, info) => {
      if (!locks) return
      const key = chunkKey(id, count++)
      keys.push(key)
      void then(async () => {
        await set(key, await chunk.arrayBuffer(), store())
        await set(infoKey(id), { ...info, owner } satisfies DraftInfo, store())
      })
    },
    end: async () => {
      if (locks) await then(() => delMany(keys, store()))
      release()
    },
  }
}

/** Una grabación a medias, y cómo olvidarla cuando ya esté a salvo. */
export interface RecoveredDraft {
  recording: Recording
  forget: () => Promise<void>
}

/** Lo que quedó a medias en este aparato y es de esta cuenta. */
export async function recoverDrafts(owner: string): Promise<RecoveredDraft[]> {
  const locks = (navigator as { locks?: LockManager }).locks
  if (!locks) return []
  try {
    const all = await entries<string, unknown>(store())
    const found: RecoveredDraft[] = []
    for (const [key, value] of all) {
      if (!key.endsWith('/info')) continue
      const info = value as DraftInfo
      const id = key.slice(0, -'/info'.length)
      if (info.owner !== owner) continue
      const free = await locks.request(lockName(id), { ifAvailable: true }, (lock) => lock !== null)
      if (!free) continue
      const mine = all.filter(([other]) => other.startsWith(`${id}/`))
      const forget = () =>
        delMany(
          mine.map(([other]) => other),
          store(),
        ).catch(() => undefined)
      const chunks = mine
        .filter(([other]) => other !== key)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([, chunk]) => chunk as ArrayBuffer)
      const old = Date.now() - info.recordedAt.getTime() > MAX_AGE_MS
      if (old || info.durationMs < MIN_DURATION_MS || chunks.length === 0) {
        await forget()
        continue
      }
      found.push({
        recording: {
          blob: new Blob(chunks, { type: info.mime }),
          mime: info.mime,
          durationMs: info.durationMs,
          peaks: info.peaks,
          recordedAt: info.recordedAt,
        },
        forget,
      })
    }
    return found
  } catch {
    return []
  }
}
