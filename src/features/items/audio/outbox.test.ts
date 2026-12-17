import { onlineManager, QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ItemAudio } from '../types'
import type * as Audios from './audios'

// IndexedDB de mentira, que sobrevive a «cerrar la app»; y la red, también.
const disk = vi.hoisted(() => new Map<string, unknown>())
vi.mock('idb-keyval', () => ({
  createStore: () => 'store',
  set: (key: string, value: unknown) => Promise.resolve(void disk.set(key, value)),
  del: (key: string) => Promise.resolve(void disk.delete(key)),
  values: () => Promise.resolve([...disk.values()]),
}))
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }))
vi.mock('./audios', async (importOriginal) => ({
  ...(await importOriginal<typeof Audios>()),
  currentUserId: vi.fn(),
  itemExists: vi.fn(),
  uploadAudio: vi.fn(),
  insertAudios: vi.fn(),
  deleteAudio: vi.fn(),
}))

const api = await import('./audios')
const {
  addToOutbox,
  dropFromOutbox,
  outboxSnapshot,
  retryOutbox,
  sendOutbox,
  startOutbox,
  takeFromOutbox,
} = await import('./outbox')

const audio = (id: string): ItemAudio => ({
  id,
  path: '',
  mime: 'audio/mp4',
  sizeBytes: 4,
  durationMs: 7000,
  peaks: [10, 80],
  recordedAt: new Date(),
  position: 1000,
  createdBy: '',
})
const data = new ArrayBuffer(4)
URL.createObjectURL = () => 'blob:voz'
const statuses = () => outboxSnapshot().map((entry) => entry.status)

let client: QueryClient
let stop: () => void
beforeEach(() => {
  vi.resetAllMocks()
  disk.clear()
  onlineManager.setOnline(true)
  vi.mocked(api.currentUserId).mockResolvedValue('ana')
  vi.mocked(api.itemExists).mockResolvedValue(true)
  vi.mocked(api.uploadAudio).mockResolvedValue()
  vi.mocked(api.insertAudios).mockResolvedValue()
  client = new QueryClient()
  stop = startOutbox(client)
})
afterEach(() => {
  stop()
  onlineManager.setOnline(true)
})

describe('la bandeja de salida de los audios (plan 09)', () => {
  it('se guarda en el aparato, se sube a tu carpeta y pasa a su nota', async () => {
    client.setQueryData(['items', { listId: 'casa' }], [{ id: 'nota' }, { id: 'otra' }])
    await addToOutbox(client, 'nota', audio('a1'), data)
    await vi.waitFor(() => {
      expect(outboxSnapshot()).toEqual([])
    })
    expect(api.uploadAudio).toHaveBeenCalledWith('ana/nota/a1.m4a', data, 'audio/mp4')
    expect(api.insertAudios).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a1', itemId: 'nota', createdBy: 'ana' }),
    ])
    expect(client.getQueryData(['items', { listId: 'casa' }])).toEqual([
      { id: 'nota', audios: [expect.objectContaining({ id: 'a1', path: 'ana/nota/a1.m4a' })] },
      { id: 'otra' },
    ])
    expect(disk.size).toBe(0)
  })

  it('sin conexión espera, aguanta cerrar la app y sale al volver la red', async () => {
    onlineManager.setOnline(false)
    await addToOutbox(client, 'nota', audio('a1'), data)
    expect(statuses()).toEqual(['waiting'])
    expect(api.uploadAudio).not.toHaveBeenCalled()

    stop()
    expect(outboxSnapshot()).toEqual([])
    stop = startOutbox(client)
    await vi.waitFor(() => {
      expect(statuses()).toEqual(['waiting'])
    })
    onlineManager.setOnline(true)
    await vi.waitFor(() => {
      expect(outboxSnapshot()).toEqual([])
    })
    expect(api.uploadAudio).toHaveBeenCalledOnce()
  })

  it('el de otra cuenta no se enseña ni se sube', async () => {
    onlineManager.setOnline(false)
    await addToOutbox(client, 'nota', audio('a1'), data)
    stop()
    vi.mocked(api.currentUserId).mockResolvedValue('bea')
    onlineManager.setOnline(true)
    stop = startOutbox(client)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(outboxSnapshot()).toEqual([])
    expect(api.uploadAudio).not.toHaveBeenCalled()
    expect(disk.size).toBe(1)
  })

  it('espera a que su nota haya llegado', async () => {
    let arrive: () => void = () => undefined
    const creating = client
      .getMutationCache()
      .build(client, {
        mutationKey: ['items', 'create'],
        mutationFn: () =>
          new Promise<void>((resolve) => {
            arrive = resolve
          }),
      })
      .execute(undefined)
    await addToOutbox(client, 'nota', audio('a1'), data)
    expect(api.itemExists).not.toHaveBeenCalled()
    arrive()
    await creating
    await vi.waitFor(() => {
      expect(outboxSnapshot()).toEqual([])
    })
  })

  it('si falla lo dice y se puede reintentar; sin espacio, también', async () => {
    vi.mocked(api.uploadAudio).mockRejectedValueOnce(new Error('500'))
    await addToOutbox(client, 'nota', audio('a1'), data)
    await vi.waitFor(() => {
      expect(statuses()).toEqual(['error'])
    })
    vi.mocked(api.uploadAudio).mockRejectedValueOnce(new api.AudioSpaceError())
    retryOutbox(client, 'a1')
    await vi.waitFor(() => {
      expect(statuses()).toEqual(['full'])
    })
    retryOutbox(client, 'a1')
    await vi.waitFor(() => {
      expect(outboxSnapshot()).toEqual([])
    })
  })

  it('si se cae la red a mitad, vuelve a esperar', async () => {
    vi.mocked(api.uploadAudio).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await addToOutbox(client, 'nota', audio('a1'), data)
    await vi.waitFor(() => {
      expect(api.uploadAudio).toHaveBeenCalledOnce()
      expect(statuses()).toEqual(['waiting'])
    })
    await sendOutbox(client)
    expect(outboxSnapshot()).toEqual([])
  })

  it('deshecho mientras se subía, no se queda arriba', async () => {
    let finish: () => void = () => undefined
    vi.mocked(api.uploadAudio).mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    await addToOutbox(client, 'nota', audio('a1'), data)
    await vi.waitFor(() => {
      expect(api.uploadAudio).toHaveBeenCalled()
    })
    await takeFromOutbox('a1')
    finish()
    await vi.waitFor(() => {
      expect(api.deleteAudio).toHaveBeenCalledWith('a1')
    })
  })

  it('deshacer la nota se lleva su audio; una nota que no existe no lo sube', async () => {
    onlineManager.setOnline(false)
    await addToOutbox(client, 'nota', audio('a1'), data)
    await dropFromOutbox('nota')
    expect(outboxSnapshot()).toEqual([])
    expect(disk.size).toBe(0)

    onlineManager.setOnline(true)
    vi.mocked(api.itemExists).mockResolvedValue(false)
    await addToOutbox(client, 'borrada', audio('a2'), data)
    await vi.waitFor(() => {
      expect(api.itemExists).toHaveBeenCalled()
      expect(statuses()).toEqual(['waiting'])
    })
    expect(api.uploadAudio).not.toHaveBeenCalled()
  })
})
