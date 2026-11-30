import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as itemsApi from '@/features/items/api'
import type { List } from '@/features/lists'
import * as listsApi from '@/features/lists/api'
import * as sharingApi from '@/features/sharing/api'
import { fakeSession, renderRoute } from '@/test/render-route'

vi.mock('@/features/items/api')
vi.mock('@/features/lists/api')
vi.mock('@/features/sharing/api')

const casa: List = {
  id: '00000000-0000-4000-a340-0000000000c1',
  name: 'Casa',
  color: 'coral',
  icon: null,
  kind: 'list',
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
}

function setDesktop(on: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string) => ({
      // Escritorio ancho: cumple los dos cortes, 768 y 1100 px (QA H45).
      matches: on && query.includes('min-width'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

describe('direcciones que no existen (QA H33, H48, H50)', () => {
  afterEach(() => {
    setDesktop(false)
  })

  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listsApi.fetchLists).mockResolvedValue([])
    vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([])
  })

  it('con sesión: la 404 propia, en español, dentro de la app y con su título', async () => {
    renderRoute('/no-existe-esta-ruta', { session: fakeSession() })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Esta página no existe' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Puede que el enlace esté mal o que ya no exista.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a Inicio' })).toHaveAttribute('href', '/')
    expect(screen.queryByText('Not Found')).not.toBeInTheDocument()
    // La navegación sigue a mano.
    expect(screen.getAllByRole('link', { name: /Hoy/ }).length).toBeGreaterThan(0)
  })

  it('con sesión: también por debajo de una ruta que sí existe', async () => {
    renderRoute('/profile/no-existe', { session: fakeSession() })
    expect(await screen.findByText('Esta página no existe')).toBeInTheDocument()
  })

  it('/lists, sin lista, lleva a Inicio', async () => {
    const { router } = renderRoute('/lists', { session: fakeSession() })
    expect(await screen.findByRole('heading', { name: 'Mis listas' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('sin sesión: antes, el acceso', async () => {
    const { router } = renderRoute('/no-existe-esta-ruta', { session: null })
    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('una lista que no existe o no compartes: «Esta lista no existe» (QA H34)', async () => {
    vi.mocked(sharingApi.fetchDeparture).mockResolvedValue(null)
    const { router } = renderRoute('/lists/00000000-0000-4000-a340-000000000999', {
      session: fakeSession(),
    })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Esta lista no existe' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Puede que la hayan borrado o que no esté compartida contigo.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a mis listas' })).toHaveAttribute('href', '/')
    expect(router.state.location.pathname).toBe('/lists/00000000-0000-4000-a340-000000000999')
  })

  it('un id mal escrito: la base da error y sale lo mismo, en vez de la pantalla en blanco (QA H47)', async () => {
    vi.mocked(itemsApi.fetchItems).mockRejectedValue(
      new Error('22P02 invalid input syntax for type uuid'),
    )
    vi.mocked(sharingApi.fetchDeparture).mockRejectedValue(
      new Error('22P02 invalid input syntax for type uuid'),
    )
    renderRoute('/lists/no-es-un-uuid', { session: fakeSession() })

    expect(
      await screen.findByText('Esta lista no existe', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
  })

  it('archivar la lista desde su pantalla sigue llevando a Inicio, sin el aviso', async () => {
    const user = userEvent.setup()
    setDesktop(true)
    vi.mocked(listsApi.fetchLists).mockResolvedValue([casa])
    vi.mocked(sharingApi.fetchDeparture).mockResolvedValue(null)
    vi.mocked(listsApi.archiveList).mockImplementation(() => {
      vi.mocked(listsApi.fetchLists).mockResolvedValue([])
      return Promise.resolve()
    })
    const { router } = renderRoute(`/lists/${casa.id}`, { session: fakeSession() })

    await user.click(await screen.findByRole('button', { name: 'Opciones de «Casa»' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Archivar' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/')
    })
    expect(screen.queryByText('Esta lista no existe')).not.toBeInTheDocument()
  })
})
