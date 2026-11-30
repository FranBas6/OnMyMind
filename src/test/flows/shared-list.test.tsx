import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { startOfDay } from 'date-fns'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Item } from '@/features/items'
import * as itemsApi from '@/features/items/api'
import type { List } from '@/features/lists'
import * as listsApi from '@/features/lists/api'
import * as pricesApi from '@/features/prices/api'
import * as profileApi from '@/features/profile/api'
import * as sharingApi from '@/features/sharing/api'
import { markArrived, markCompleted, resetLiveRows } from '@/features/sharing/liveRows'
import type { ListPerson } from '@/features/sharing/schemas'
import * as todayApi from '@/features/today/api'
import { dayKey } from '@/features/today/today'
import { queryKeys } from '@/lib/query/queryKeys'
import { fakeSession, renderRoute, testProfile } from '@/test/render-route'

vi.mock('@/features/items/api')
vi.mock('@/features/lists/api')
vi.mock('@/features/today/api')
vi.mock('@/features/profile/api')
vi.mock('@/features/prices/api')
vi.mock('@/features/sharing/api', async (importOriginal) => ({
  ...(await importOriginal<typeof sharingApi>()),
  fetchSharedPeople: vi.fn(),
  fetchDeparture: vi.fn(),
  fetchListPeople: vi.fn(),
  fetchActiveInvite: vi.fn(),
  subscribeToLiveChanges: () => () => undefined,
}))

const session = fakeSession()
const ME = session.user.id
const MARTA = '00000000-0000-0000-0000-00000000000b'
const ANA = '00000000-0000-0000-0000-00000000000a'

function list(id: string, name: string, overrides: Partial<List> = {}): List {
  return {
    id,
    name,
    color: 'blue',
    icon: null,
    kind: 'shopping',
    view: 'list',
    position: 2000,
    counters: {
      pending: 2,
      done: 1,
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

function item(id: string, title: string, overrides: Partial<Item> = {}): Item {
  return {
    id,
    listId: 'compras',
    kind: 'shopping',
    parentId: null,
    chooseOne: false,
    chosenId: null,
    sealed: null,
    title,
    notes: null,
    status: 'pending',
    priority: null,
    dueAt: null,
    allDay: false,
    recurrence: null,
    trial: false,
    autoPay: true,
    position: 1000,
    completedAt: null,
    createdAt: new Date(2026, 9, 1),
    leftInboxId: null,
    leftInboxAt: null,
    url: null,
    urlTitle: null,
    imageUrl: null,
    imagePath: null,
    urlSite: null,
    priceCents: null,
    currency: 'EUR',
    priceSource: null,
    previousPriceCents: null,
    priceCheckedAt: null,
    links: [],
    images: [],
    files: [],
    priceLinkId: null,
    priceStore: null,
    priceTracking: null,
    createdBy: ME,
    completedBy: null,
    ...overrides,
  }
}

const person = (userId: string, displayName: string, isOwner: boolean): ListPerson => ({
  userId,
  displayName,
  avatarUrl: null,
  isOwner,
  joinedAt: isOwner ? null : new Date(2026, 9, 3),
})

const inbox = list('i', 'En mente', { kind: 'inbox', color: 'indigo', position: 1000 })
// Tuya, compartida con Marta; y la de Ana, compartida contigo; y una que no comparte nadie.
const compras = list('compras', 'Compras')
const casaDeAna = list('casa-ana', 'Casa de Ana', { kind: 'tasks', isOwner: false })
const trabajo = list('trabajo', 'Trabajo', { kind: 'tasks', color: 'pink' })

const shared = new Map([
  ['compras', [person(ME, 'fran', true), person(MARTA, 'Marta', false)]],
  ['casa-ana', [person(ANA, 'Ana', true), person(ME, 'fran', false)]],
])

function seedLists(lists: List[] = [inbox, compras, casaDeAna, trabajo]) {
  vi.mocked(listsApi.fetchLists).mockResolvedValue(lists)
  vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
  vi.mocked(listsApi.fetchRecentCaptures).mockResolvedValue([])
  vi.mocked(sharingApi.fetchSharedPeople).mockResolvedValue(shared)
  vi.mocked(sharingApi.fetchDeparture).mockResolvedValue(null)
  return lists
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

describe('una lista compartida en el día a día (3.3, diseño 20)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetLiveRows()
  })
  afterEach(() => {
    setDesktop(false)
  })

  it('Inicio y sidebar dicen qué está compartido, y con quién (M1, D3)', async () => {
    setDesktop(true)
    const lists = seedLists()
    renderRoute('/', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.latest('i', 3), [])
      },
    })
    const main = await screen.findByRole('main')
    expect(
      await within(main).findByRole('link', { name: /^Compras.*compartida con Marta/ }),
    ).toBeInTheDocument()
    expect(
      within(main).getByRole('link', { name: /^Casa de Ana.*compartida con Ana/ }),
    ).toBeInTheDocument()
    expect(within(main).getByRole('link', { name: /^Trabajo/ })).not.toHaveTextContent('compartida')

    const sidebar = screen.getByRole('region', { name: 'Mis listas' })
    const sidebarLink = (name: string) =>
      within(sidebar)
        .getAllByRole('link')
        .find((link) => link.textContent.includes(name))
    expect(sidebarLink('Compras')).toHaveTextContent('Compras (compartida)')
    expect(sidebarLink('Trabajo')).not.toHaveTextContent('compartida')
  })

  it('el detalle: «con Marta», sus iniciales abren la hoja y lo suyo lleva su inicial (M2)', async () => {
    const user = userEvent.setup()
    const lists = seedLists()
    const leche = item('leche', 'Leche', { createdBy: MARTA })
    const pan = item('pan', 'Pan', { position: 2000 })
    const huevos = item('huevos', 'Huevos', {
      status: 'bought',
      completedAt: new Date(2026, 9, 5),
      completedBy: MARTA,
      position: 3000,
    })
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([leche, pan, huevos])
    vi.mocked(sharingApi.fetchListPeople).mockResolvedValue(shared.get('compras') ?? [])
    vi.mocked(sharingApi.fetchActiveInvite).mockResolvedValue(null)
    renderRoute('/lists/compras', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.byList('compras'), [leche, pan, huevos])
      },
    })

    // Textos comunes (5.3): «hecha» también en una lista de compras.
    expect(await screen.findByText('2 pendientes · 1 hecha · con Marta')).toBeInTheDocument()
    const rows = screen.getByRole('list', { name: 'Ítems' })
    const row = (title: string) =>
      within(rows).getByRole('button', { name: title }).closest('li') as HTMLElement
    // Dos veces: la línea de móvil y la de escritorio (una de las dos, oculta).
    expect(await within(row('Leche')).findAllByText('Lo añadió Marta')).not.toHaveLength(0)
    expect(within(row('Pan')).queryByText(/Lo añadió/)).not.toBeInTheDocument()
    // «Fuera de la cabeza» está abierta: lo que compró Marta lleva su inicial.
    expect(await screen.findByText('Lo completó Marta')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Compartir «Compras»' }))
    expect(await screen.findByRole('dialog', { name: 'Compartir «Compras»' })).toBeInTheDocument()
  })

  it('de la lista de Ana no se puede mover nada a una lista tuya (QA, opción b)', async () => {
    const user = userEvent.setup()
    const anaSuper = list('super-ana', 'Súper de Ana', { isOwner: false, ownerId: ANA })
    const anaCasa = { ...casaDeAna, ownerId: ANA }
    const lists = seedLists([inbox, compras, anaCasa, anaSuper, trabajo])
    const panId = '00000000-0000-4000-8000-0000000000aa'
    const pan = item(panId, 'Pan', { listId: 'casa-ana', kind: 'task', status: 'pending' })
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([pan])
    renderRoute(`/lists/casa-ana?item=${panId}`, {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.byList('casa-ana'), [pan])
      },
    })

    const detail = await screen.findByRole('dialog', { name: /Detalle de «Pan»/ })
    await user.click(within(detail).getByRole('button', { name: 'Mover a otra lista' }))
    const sheet = await screen.findByRole('dialog', { name: /Mover «Pan» a…/ })
    // Solo a otra lista de Ana; ni «En mente» ni tus listas.
    expect(within(sheet).getByRole('button', { name: /^Súper de Ana/ })).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /^Trabajo/ })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /^Compras/ })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /^En mente/ })).not.toBeInTheDocument()
  })

  it('en directo: lo que añade Marta entra resaltado y lo que compra se queda un momento (M7, M8)', async () => {
    const lists = seedLists()
    const leche = item('leche', 'Leche', { createdBy: MARTA })
    const pan = item('pan', 'Pan', {
      createdBy: MARTA,
      status: 'bought',
      completedAt: new Date(),
      completedBy: MARTA,
      position: 2000,
      priceCents: 320,
    })
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([leche, pan])
    // Lo que marca el canal al llegar el mensaje de Marta (`createLiveSync`).
    markArrived(['leche'])
    markCompleted(['pan'])
    renderRoute('/lists/compras', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.byList('compras'), [leche, pan])
      },
    })

    const rows = await screen.findByRole('list', { name: 'Ítems' })
    const row = (title: string) =>
      within(rows).getByRole('button', { name: title }).closest('li') as HTMLElement
    // Dos veces: la línea de móvil y la de escritorio (una de las dos, oculta).
    expect(await within(rows).findAllByText('Marta lo ha comprado')).toHaveLength(2)
    expect(within(row('Pan')).getByRole('button', { name: 'Pan' })).toHaveClass('line-through')
    expect(row('Leche').querySelector('[class*="animate-arrive"]')).not.toBeNull()

    // Pasado el momento, baja a «Fuera de la cabeza» con su inicial, como siempre.
    act(() => {
      resetLiveRows()
    })
    expect(within(rows).queryByRole('button', { name: 'Pan' })).not.toBeInTheDocument()
    expect(await screen.findByText('Lo completó Marta')).toBeInTheDocument()
    expect(row('Leche').querySelector('[class*="animate-arrive"]')).toBeNull()
  })

  it('Hoy: el grupo de una lista compartida dice con quién (M6)', async () => {
    const lists = seedLists()
    const regalo = item('regalo', 'Comprar el regalo de Lucía', {
      listId: 'casa-ana',
      kind: 'task',
      createdBy: ANA,
      dueAt: startOfDay(new Date()),
      allDay: true,
    })
    vi.mocked(todayApi.fetchToday).mockResolvedValue([regalo])
    renderRoute('/today', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.today(dayKey(new Date())), [regalo])
      },
    })
    const heading = await screen.findByRole('heading', { name: /Casa de Ana/ })
    expect(await within(heading).findByText('con Ana')).toBeInTheDocument()
    expect(await screen.findByText('Lo añadió Ana')).toBeInTheDocument()
  })

  it('te quitan y tenías la lista abierta: lo dice (M9)', async () => {
    const lists = seedLists([inbox, compras])
    vi.mocked(sharingApi.fetchDeparture).mockResolvedValue({
      reason: 'removed',
      listName: 'Casa de Ana',
      ownerName: 'Ana',
    })
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([])
    renderRoute('/lists/casa-ana', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
      },
    })
    expect(
      await screen.findByRole('heading', { name: 'Ya no estás en «Casa de Ana»' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Ana te ha quitado de la lista. Lo que añadiste se queda en ella.'),
    ).toBeInTheDocument()
    expect(sharingApi.fetchDeparture).toHaveBeenCalledWith('casa-ana')
  })

  it('una lista que ya no está y sin nada que contar: «Esta lista no existe» (QA H34)', async () => {
    const lists = seedLists([inbox, compras])
    const { router } = renderRoute('/lists/borrada', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.items.latest('i', 3), [])
      },
    })
    // Antes llevaba a Inicio sin decir nada; quitarla tú desde la app sí lleva a Inicio
    // (`not-found.test.tsx`).
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Esta lista no existe' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/lists/borrada')
  })

  it('borrar la cuenta: dice qué pasa con cada lista compartida (P1)', async () => {
    const user = userEvent.setup()
    const lists = seedLists()
    vi.mocked(pricesApi.fetchSavings).mockResolvedValue(0)
    const profile = testProfile(ME)
    vi.mocked(profileApi.fetchProfile).mockResolvedValue(profile)
    vi.mocked(profileApi.fetchAccountCounts).mockResolvedValue({ lists: 2, items: 9 })
    renderRoute('/profile', {
      session,
      seed: (queryClient) => {
        queryClient.setQueryData(queryKeys.lists.all, lists)
        queryClient.setQueryData(queryKeys.lists.archived, [])
        queryClient.setQueryData(queryKeys.profile(), profile)
      },
    })
    const account = await screen.findByRole('region', { name: 'Cuenta' })
    await user.click(within(account).getByRole('button', { name: 'Borrar la cuenta' }))
    const dialog = await screen.findByRole('dialog', { name: '¿Borrar tu cuenta?' })
    const notice = await within(dialog).findByRole('region', { name: 'Listas compartidas' })
    expect(within(notice).getByText('«Compras» se borrará también para Marta.')).toBeInTheDocument()
    expect(
      within(notice).getByText('Saldrás de «Casa de Ana». Lo que añadiste se queda.'),
    ).toBeInTheDocument()
    expect(within(notice).queryByText(/Trabajo/)).not.toBeInTheDocument()
    expect(profileApi.fetchAccountCounts).toHaveBeenCalledWith(ME)
  })
})
