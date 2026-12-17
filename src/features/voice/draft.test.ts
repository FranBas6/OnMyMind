import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const disk = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  createStore: () => 'store',
  set: (key: string, value: unknown) => Promise.resolve(void disk.set(key, value)),
  delMany: (keys: string[]) => {
    for (const key of keys) disk.delete(key)
    return Promise.resolve()
  },
  entries: () => Promise.resolve([...disk.entries()]),
}))

const { recoverDrafts, startDraft } = await import('./draft')

// Los candados del navegador: se tienen hasta que se sueltan, o hasta que la página muere.
const held = new Set<string>()
const locks = {
  request: async (
    name: string,
    options: { ifAvailable?: boolean } | (() => Promise<unknown>),
    run?: (lock: object | null) => unknown,
  ) => {
    if (typeof options === 'function') {
      held.add(name)
      await options()
      held.delete(name)
      return undefined
    }
    return run?.(held.has(name) ? null : {})
  },
}

const chunk = (text: string) => {
  const blob = new Blob([text])
  blob.arrayBuffer = () => Promise.resolve(new TextEncoder().encode(text).buffer)
  return blob
}
const info = (durationMs: number, recordedAt = new Date()) => ({
  mime: 'audio/mp4',
  recordedAt,
  durationMs,
  peaks: [10, 80],
})
const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

describe('una grabación a medias (plan 09)', () => {
  beforeEach(() => {
    disk.clear()
    held.clear()
    Object.defineProperty(navigator, 'locks', { value: locks, configurable: true })
  })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks')
  })

  it('si la app muere grabando, al volver está lo dicho, en orden, y solo para su cuenta', async () => {
    const draft = startDraft('ana')
    draft.add(chunk('uno-'), info(1000))
    draft.add(chunk('dos'), info(2000))
    await settle()
    // Sigue grabando: otra pestaña no la toca.
    expect(await recoverDrafts('ana')).toEqual([])

    held.clear()
    expect(await recoverDrafts('bea')).toEqual([])
    const [found] = await recoverDrafts('ana')
    expect(found?.recording).toMatchObject({ durationMs: 2000, mime: 'audio/mp4', peaks: [10, 80] })
    expect(found?.recording.blob.size).toBe('uno-dos'.length)
    await found?.forget()
    expect(disk.size).toBe(0)
  })

  it('terminada bien, no queda nada', async () => {
    const draft = startDraft('ana')
    draft.add(chunk('uno'), info(5000))
    await draft.end()
    expect(disk.size).toBe(0)
    expect(await recoverDrafts('ana')).toEqual([])
  })

  it('lo muy corto o muy viejo se borra sin más', async () => {
    startDraft('ana').add(chunk('a'), info(300))
    startDraft('ana').add(chunk('b'), info(9000, new Date(Date.now() - 30 * 24 * 3600 * 1000)))
    await settle()
    held.clear()
    expect(await recoverDrafts('ana')).toEqual([])
    expect(disk.size).toBe(0)
  })
})
