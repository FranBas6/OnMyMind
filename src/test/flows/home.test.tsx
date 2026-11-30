import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { List, RecentCapture } from '@/features/lists'
import { queryKeys } from '@/lib/query/queryKeys'
import { fakeSession, renderRoute } from '@/test/render-route'

const session = fakeSession()

function list(id: string, name: string, kind: List['kind'], pending: number, cents = 0): List {
  return {
    id,
    name,
    color: 'indigo',
    icon: null,
    kind,
    view: kind === 'events' ? 'agenda' : 'list',
    position: 1000,
    counters: {
      pending,
      done: 0,
      pendingPriceCents: cents,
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
}

function renderHome(lists: List[], captures: RecentCapture[] = []) {
  return renderRoute('/', {
    session,
    seed: (queryClient) => {
      queryClient.setQueryData(queryKeys.lists.all, lists)
      queryClient.setQueryData(queryKeys.items.latest('i', 3), captures)
    },
  })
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

describe('Inicio', () => {
  afterEach(() => {
    setDesktop(false)
  })

  it('«En mente» fijada arriba y el resto en la rejilla, con contador y total', async () => {
    renderHome([
      list('i', 'En mente', 'inbox', 1),
      list('a', 'Casa', 'tasks', 4),
      list('b', 'Compras', 'shopping', 2, 37800),
    ])

    const inbox = await screen.findByRole('link', { name: /En mente/ })
    expect(inbox).toHaveTextContent('1 cosa sin ordenar')
    expect(inbox).toHaveAttribute('href', '/lists/i')

    const grid = screen.getByRole('list', { name: 'Mis listas' })
    const casa = within(grid).getByRole('link', { name: /Casa/ })
    // Las listas no tienen tipo (5.3): su tarjeta dice lo que hay (diseño 25, B9).
    expect(casa).not.toHaveTextContent('Lista')
    expect(casa).toHaveTextContent('4 pendientes')
    const compras = within(grid).getByRole('link', { name: /Compras/ })
    expect(compras).toHaveTextContent('2 pendientes')
    expect(compras).toHaveTextContent('378 €')
    expect(within(grid).queryByText('En mente')).not.toBeInTheDocument()
  })

  it('si solo existe «En mente», estado vacío', async () => {
    renderHome([list('i', 'En mente', 'inbox', 0)])

    expect(await screen.findByText('Aún no hay listas.')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Mis listas' })).not.toBeInTheDocument()
  })

  it('en escritorio, «En mente» enseña las últimas capturas y «Nueva lista» funciona', async () => {
    setDesktop(true)
    renderHome(
      [list('i', 'En mente', 'inbox', 2), list('a', 'Casa', 'tasks', 4)],
      [
        { id: 'c1', title: 'Comprar pilas AA', createdAt: new Date() },
        { id: 'c2', title: 'Llamar a Marta', createdAt: new Date(Date.now() - 26 * 3_600_000) },
      ],
    )

    // En escritorio el sidebar también tiene un enlace «En mente»: se busca en el contenido.
    const main = await screen.findByRole('main')
    const inbox = await within(main).findByRole('link', { name: /En mente/ })
    expect(inbox).toHaveTextContent('Comprar pilas AA')
    expect(inbox).toHaveTextContent('ahora')
    expect(inbox).toHaveTextContent('Llamar a Marta')
    // La cabecera trae el botón redondo (móvil) y «+ Nueva lista» (escritorio); jsdom no aplica CSS.
    const newListButtons = within(main).getAllByRole('button', { name: 'Nueva lista' })
    expect(newListButtons.length).toBeGreaterThan(0)
    newListButtons.forEach((button) => {
      expect(button).toBeEnabled()
    })
  })
})
