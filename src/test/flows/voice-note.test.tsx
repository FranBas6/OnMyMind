import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as Audios from '@/features/items/audio/audios'
import * as itemsApi from '@/features/items/api'
import * as listsApi from '@/features/lists/api'
import type { List } from '@/features/lists'
import { queryKeys } from '@/lib/query/queryKeys'
import { pretendDevice } from '@/test/device'
import { fakeSession, renderRoute } from '@/test/render-route'
import type * as Draft from '@/features/voice/draft'

vi.mock('@/features/items/api')
vi.mock('@/features/lists/api')
vi.mock('@/features/items/audio/audios', async (importOriginal) => ({
  ...(await importOriginal<typeof Audios>()),
  currentUserId: () => Promise.resolve('ana'),
  itemExists: () => Promise.resolve(true),
  uploadAudio: vi.fn(() => Promise.resolve()),
  insertAudios: vi.fn(() => Promise.resolve()),
  deleteAudio: vi.fn(() => Promise.resolve()),
  signedAudioUrl: (path: string) => Promise.resolve(`https://firmado/${path}`),
}))
const recoverDrafts = vi.hoisted(() => vi.fn())
vi.mock('@/features/voice/draft', async (importOriginal) => ({
  ...(await importOriginal<typeof Draft>()),
  recoverDrafts,
}))
const audiosApi = await import('@/features/items/audio/audios')

const session = fakeSession()

function list(id: string, name: string, overrides: Partial<List> = {}): List {
  return {
    id,
    name,
    color: 'coral',
    icon: null,
    kind: 'tasks',
    view: 'list',
    position: 2000,
    counters: {
      pending: 0,
      done: 0,
      pendingPriceCents: 0,
      payments: 0,
      trials: 0,
      yearlyCents: null,
      onceCents: 0,
      notes: 0,
      kinds: { note: 0, task: 0, shopping: 0, event: 0 },
    },
    archivedAt: null,
    isOwner: true,
    hidden: false,
    ...overrides,
  }
}

const inbox = list('i', 'En mente', { kind: 'inbox', color: 'indigo', position: 1000 })
const casa = list('casa', 'Casa', {
  counters: {
    pending: 4,
    done: 2,
    pendingPriceCents: 0,
    payments: 0,
    trials: 0,
    yearlyCents: null,
    onceCents: 0,
    notes: 0,
    kinds: { note: 0, task: 0, shopping: 0, event: 0 },
  },
})

/** Una grabadora de mentira: graba lo que sea y suelta un trozo al parar. */
class FakeRecorder {
  static isTypeSupported = (type: string) => type.startsWith('audio/mp4')
  state: RecordingState = 'inactive'
  mimeType = 'audio/mp4;codecs=mp4a.40.2'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  start() {
    this.state = 'recording'
  }
  pause() {
    this.state = 'paused'
  }
  resume() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    const data = new Blob(['voz'], { type: this.mimeType })
    // jsdom no tiene `Blob.arrayBuffer`.
    setTimeout(() => {
      this.ondataavailable?.({ data })
      this.onstop?.()
    })
  }
}

const track = { stop: vi.fn(), onmute: null, onunmute: null, onended: null }
const getUserMedia = vi.fn()
let now = 0

function renderHome() {
  vi.mocked(listsApi.fetchLists).mockResolvedValue([inbox, casa])
  vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
  vi.mocked(itemsApi.fetchItems).mockReturnValue(new Promise(() => undefined))
  vi.mocked(itemsApi.createItem).mockResolvedValue()
  return renderRoute('/lists/i', {
    session,
    seed: (queryClient) => {
      queryClient.setQueryData(queryKeys.lists.all, [inbox, casa])
      queryClient.setQueryData(queryKeys.lists.archived, [])
      queryClient.setQueryData(queryKeys.items.byList('i'), [])
    },
  })
}

async function startTalking(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Grabar una nota de voz' }))
  return screen.findByRole('dialog', { name: 'Captura rápida' })
}

/** Que pasen unos segundos grabando. */
async function talk(seconds: number) {
  now += seconds * 1000
  await act(() => new Promise((resolve) => setTimeout(resolve, 150)))
}

describe('notas de voz (plan 09, diseño 32)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    now = 1000
    recoverDrafts.mockResolvedValue([])
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    })
    getUserMedia.mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track] })
    Blob.prototype.arrayBuffer = () => Promise.resolve(new ArrayBuffer(3))
    URL.createObjectURL = () => 'blob:voz'
  })
  afterEach(async () => {
    toast.dismiss()
    await new Promise((resolve) => setTimeout(resolve, 300))
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'mediaDevices')
    onlineManager.setOnline(true)
  })

  it('desde una lista: graba, «Guardar» crea la nota con su audio y se sube', async () => {
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    expect(await within(sheet).findByText('Grabando')).toBeInTheDocument()
    await talk(42)
    expect(within(sheet).getByRole('timer')).toHaveTextContent('0:42')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Nota de voz en En mente')).toBeInTheDocument()
    expect(track.stop).toHaveBeenCalled()
    const created = vi.mocked(itemsApi.createItem).mock.calls[0]?.[0]
    expect(created).toMatchObject({ listId: 'i', kind: 'note' })
    expect(created?.title).toMatch(/^Nota de voz · \d+ \w+, \d\d:\d\d$/)
    expect(await screen.findByRole('button', { name: /^Escuchar «Nota de voz/ })).toBeEnabled()
    await waitFor(() => {
      expect(audiosApi.insertAudios).toHaveBeenCalledWith([
        expect.objectContaining({ itemId: created?.id, mime: 'audio/mp4', durationMs: 42000 }),
      ])
    })
  })

  it('sin conexión se guarda y se escucha, y dice que se subirá', async () => {
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    act(() => {
      onlineManager.setOnline(false)
    })
    await talk(5)
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Pendiente de subir')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Escuchar «Nota de voz/ })).toBeEnabled()
    expect(audiosApi.uploadAudio).not.toHaveBeenCalled()
  })

  it('cerrar la hoja es guardar', async () => {
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(5)
    await user.keyboard('{Escape}')
    expect(await screen.findByText('Nota de voz en En mente')).toBeInTheDocument()
  })

  it('descartar: lo corto se deshace y lo largo se pregunta', async () => {
    const user = userEvent.setup()
    renderHome()
    let sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(4)
    await user.click(within(sheet).getByRole('button', { name: 'Descartar' }))
    expect(await screen.findByText('Grabación descartada')).toBeInTheDocument()
    expect(itemsApi.createItem).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    await waitFor(() => {
      expect(itemsApi.createItem).toHaveBeenCalledOnce()
    })

    sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(84)
    await user.click(within(sheet).getByRole('button', { name: 'Descartar' }))
    const ask = await within(sheet).findByRole('alertdialog', {
      name: '¿Descartar 1:24 de grabación?',
    })
    // En pausa, el tiempo no corre.
    await talk(30)
    await user.click(within(ask).getByRole('button', { name: 'Seguir grabando' }))
    await talk(1)
    expect(within(sheet).getByRole('timer')).toHaveTextContent('1:25')
    await user.click(within(sheet).getByRole('button', { name: 'Descartar' }))
    await user.click(await within(sheet).findByRole('button', { name: 'Sí, descartar' }))
    await waitFor(() => {
      expect(sheet).not.toBeInTheDocument()
    })
    expect(itemsApi.createItem).toHaveBeenCalledOnce()
  })

  it('al bloquear el móvil se corta, se guarda y lo dice al volver', async () => {
    pretendDevice('android')
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(5)
    visibility.mockReturnValue('hidden')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => {
      expect(itemsApi.createItem).toHaveBeenCalledOnce()
    })
    expect(screen.queryByText(/se cortó/)).not.toBeInTheDocument()
    now += 60_000
    visibility.mockReturnValue('visible')
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(
      await screen.findByText('La grabación se cortó en 0:05. Está en En mente.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ver' })).toBeInTheDocument()
  })

  it('a los cinco minutos se guarda sola, avisando antes', async () => {
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(271)
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Quedan 30 segundos')
    await talk(29)
    expect(
      await screen.findByText('Llegaste a 5 minutos. Guardada en En mente.'),
    ).toBeInTheDocument()
  })

  it('sin permiso lo explica, y se puede escribir', async () => {
    getUserMedia.mockRejectedValue(new DOMException('', 'NotAllowedError'))
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    expect(await within(sheet).findByText('El micrófono no tiene permiso')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Escribirlo' }))
    const field = await within(sheet).findByLabelText('¿Qué tienes en mente?')
    // Con el campo vacío, «Hablar»; escribiendo, «Guardar» y el micrófono al lado.
    expect(within(sheet).getByRole('button', { name: /^Hablar/ })).toBeInTheDocument()
    await user.type(field, 'Pilas para el mando')
    expect(within(sheet).queryByRole('button', { name: /^Hablar/ })).not.toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Guardar' })).toBeEnabled()

    getUserMedia.mockResolvedValue({ getTracks: () => [track], getAudioTracks: () => [track] })
    await user.click(within(sheet).getByRole('button', { name: 'Grabar una nota de voz' }))
    await within(sheet).findByText('Grabando')
    await talk(3)
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => {
      expect(vi.mocked(itemsApi.createItem).mock.calls[0]?.[0]).toMatchObject({
        title: 'Pilas para el mando',
        kind: 'note',
      })
    })
  })

  it('en la ficha: se escucha, se graba otro y se quita con «Deshacer» (F1, F5, F7, F8)', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    const user = userEvent.setup()
    renderHome()
    const sheet = await startTalking(user)
    await within(sheet).findByText('Grabando')
    await talk(42)
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => {
      expect(audiosApi.insertAudios).toHaveBeenCalledOnce()
    })

    await user.click(await screen.findByRole('button', { name: /^Nota de voz ·/ }))
    const detail = await screen.findByRole('dialog', { name: /Detalle de/ })
    const box = await within(detail).findByRole('region', { name: 'Audios' })
    expect(within(box).getByText('1 de 5')).toBeInTheDocument()
    await user.click(within(box).getByRole('button', { name: 'Escuchar: Audio' }))
    expect(play).toHaveBeenCalledOnce()
    await user.click(within(box).getByRole('button', { name: /^Velocidad 1×/ }))
    expect(within(box).getByRole('button', { name: /^Velocidad 1,5×/ })).toBeInTheDocument()
    // Con audio, su botón se va de la fila de añadir.
    expect(within(detail).queryByRole('button', { name: '+ Audio' })).not.toBeInTheDocument()

    await user.click(within(box).getByRole('button', { name: 'Otro audio' }))
    const recording = await screen.findByRole('dialog', { name: 'Grabar un audio' })
    expect(await within(recording).findByText('Grabando')).toBeInTheDocument()
    await talk(3)
    expect(within(recording).getByText(/^Se añade a/)).toHaveTextContent('Nota de voz')
    await user.click(within(recording).getByRole('button', { name: 'Guardar' }))
    expect(await within(box).findByText('2 de 5')).toBeInTheDocument()
    await waitFor(() => {
      expect(audiosApi.insertAudios).toHaveBeenCalledTimes(2)
    })
    expect(vi.mocked(audiosApi.insertAudios).mock.calls[1]?.[0]).toEqual([
      expect.objectContaining({ position: 2000, durationMs: 3000 }),
    ])

    await user.click(within(box).getByRole('button', { name: 'Audio 2: opciones' }))
    await user.click(await screen.findByRole('menuitem', { name: /Quitar el audio/ }))
    expect(await within(box).findByText('1 de 5')).toBeInTheDocument()
    expect(audiosApi.deleteAudio).toHaveBeenCalledOnce()
    const removed = (await screen.findByText('Audio quitado')).parentElement
    if (!removed) throw new Error('Sin aviso')
    // Con la ficha abierta, el aviso se toca y la ficha sigue ahí.
    await user.click(within(removed).getByRole('button', { name: 'Deshacer' }))
    expect(await within(box).findByText('2 de 5')).toBeInTheDocument()
    window.localStorage.removeItem('omm.audioRate')
  })

  it('si la app se cerró de golpe grabando, la nota está al volver', async () => {
    const forget = vi.fn(() => Promise.resolve())
    recoverDrafts.mockResolvedValueOnce([
      {
        recording: {
          blob: new Blob(['voz']),
          mime: 'audio/mp4',
          durationMs: 84_000,
          peaks: [],
          recordedAt: new Date(2026, 11, 17, 10, 40),
        },
        forget,
      },
    ])
    renderHome()
    expect(
      await screen.findByText('Recuperamos una grabación de 1:24. Está en En mente.'),
    ).toBeInTheDocument()
    expect(vi.mocked(itemsApi.createItem).mock.calls[0]?.[0]).toMatchObject({
      listId: 'i',
      title: 'Nota de voz · 17 dic, 10:40',
    })
    await waitFor(() => {
      expect(forget).toHaveBeenCalledOnce()
    })
  })
})
