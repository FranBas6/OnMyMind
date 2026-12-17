import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// El de verdad (setup.ts lo sustituye para el resto de tests), con Supabase de mentira.
const { rpc, from, remove } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), remove: vi.fn() }))
vi.unmock('@/features/items/media/photoCleanup')
vi.mock('@/lib/supabase/client', () => ({ supabase: { rpc, storage: { from } } }))

const {
  cleanupPhotosDaily,
  CLEANUP_DELAY_MS,
  removeAllPhotos,
  removeOrphanPhotos,
  schedulePhotoCleanup,
} = await import('./photoCleanup')

beforeEach(() => {
  vi.resetAllMocks()
  remove.mockResolvedValue({ data: [], error: null })
  from.mockReturnValue({ remove })
  window.localStorage.clear()
})
afterEach(() => {
  vi.useRealTimers()
})

const paths = (count: number) => Array.from({ length: count }, (_, i) => `u1/i${i}/f.webp`)

/** La base contesta a cada función con lo suyo; lo que no se dice, vacío. */
function answers(byName: Record<string, string[]>) {
  rpc.mockImplementation((name: string) =>
    Promise.resolve({ data: byName[name] ?? [], error: null }),
  )
}

describe('las fotos que ya no usa nadie (2.8)', () => {
  it('borra lo que dice la base, de cien en cien', async () => {
    answers({ orphan_photos: paths(230) })
    expect(await removeOrphanPhotos()).toBe(230)
    expect(rpc).toHaveBeenCalledWith('orphan_photos')
    expect(from).toHaveBeenCalledWith('item-images')
    expect(remove.mock.calls.map((call) => (call[0] as string[]).length)).toEqual([100, 100, 30])
  })

  it('y los documentos, de su bucket (6.1)', async () => {
    answers({ orphan_photos: paths(1), orphan_files: ['u1/i1/a/plan.pdf'] })
    expect(await removeOrphanPhotos()).toBe(2)
    expect(rpc).toHaveBeenCalledWith('orphan_files')
    expect(from).toHaveBeenCalledWith('item-files')
    expect(remove).toHaveBeenCalledWith(['u1/i1/a/plan.pdf'])
  })

  it('y los audios, del suyo (plan 09)', async () => {
    answers({ orphan_audios: ['u1/i1/a1.m4a'], own_audios: ['u1/i1/a1.m4a', 'u1/i2/a2.webm'] })
    expect(await removeOrphanPhotos()).toBe(1)
    expect(from).toHaveBeenLastCalledWith('item-audios')
    expect(remove).toHaveBeenCalledWith(['u1/i1/a1.m4a'])

    await removeAllPhotos()
    expect(remove).toHaveBeenCalledWith(['u1/i1/a1.m4a', 'u1/i2/a2.webm'])
  })

  it('sin huérfanas no borra nada; si Storage falla, lo dice', async () => {
    rpc.mockResolvedValue({ data: [], error: null })
    expect(await removeOrphanPhotos()).toBe(0)
    expect(remove).not.toHaveBeenCalled()

    rpc.mockResolvedValue({ data: paths(1), error: null })
    remove.mockResolvedValue({ data: null, error: new Error('403') })
    await expect(removeOrphanPhotos()).rejects.toThrow('403')
  })

  it('para borrar la cuenta, todas las tuyas, también los documentos', async () => {
    answers({ own_photos: paths(3), own_files: ['u1/i1/a/plan.pdf'] })
    await removeAllPhotos()
    expect(rpc).toHaveBeenCalledWith('own_photos')
    expect(rpc).toHaveBeenCalledWith('own_files')
    expect(remove).toHaveBeenCalledWith(paths(3))
    expect(remove).toHaveBeenCalledWith(['u1/i1/a/plan.pdf'])
  })

  it('varias peticiones seguidas se quedan en una, pasado el «Deshacer»', async () => {
    vi.useFakeTimers()
    rpc.mockResolvedValue({ data: [], error: null })
    schedulePhotoCleanup()
    await vi.advanceTimersByTimeAsync(10_000)
    schedulePhotoCleanup()
    await vi.advanceTimersByTimeAsync(CLEANUP_DELAY_MS - 1)
    expect(rpc).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(rpc).toHaveBeenCalledWith('orphan_photos')
    expect(rpc).toHaveBeenCalledTimes(3)
  })

  it('al abrir la app, una vez al día', async () => {
    vi.useFakeTimers()
    rpc.mockResolvedValue({ data: [], error: null })
    const now = Date.UTC(2026, 9, 5, 10)
    cleanupPhotosDaily(now)
    await vi.advanceTimersByTimeAsync(CLEANUP_DELAY_MS)
    cleanupPhotosDaily(now + 60 * 60 * 1000)
    await vi.advanceTimersByTimeAsync(CLEANUP_DELAY_MS)
    // Una limpieza son tres preguntas a la base: las fotos, los documentos y los audios.
    expect(rpc).toHaveBeenCalledTimes(3)
    cleanupPhotosDaily(now + 25 * 60 * 60 * 1000)
    await vi.advanceTimersByTimeAsync(CLEANUP_DELAY_MS)
    expect(rpc).toHaveBeenCalledTimes(6)
  })
})
