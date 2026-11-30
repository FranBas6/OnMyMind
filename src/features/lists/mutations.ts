import type { QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { errorMessage } from '@/lib/query/errors'
import { durableMutation, WAITS_FOR_NETWORK } from '@/lib/query/mutations'
import { withPositions, type Positioned } from '@/lib/reorder'
import { queryKeys } from '@/lib/query/queryKeys'

import { updateListPositions, updateListView } from './api'
import type { List, ListView } from './types'

/*
 * La caché de las listas y sus mutaciones duraderas (2.10), aparte de los hooks: el QueryClient
 * las registra al arrancar, también en el acceso, y desde aquí no arrastran ninguna pantalla
 * (QA H32). Los hooks de `hooks/useListMutations.ts` las usan.
 */
/** Foto de las cachés de listas, para poder volver atrás si el servidor falla. */
export interface ListsSnapshot {
  active: List[] | undefined
  archived: List[] | undefined
  /** Las ocultas (5.8), si están desbloqueadas, y cuáles son. */
  hidden: List[] | undefined
  hiddenIds: string[] | undefined
}

/** Lo que cambia una mutación en cada caché de listas. */
export interface ListsChange {
  active?: (lists: List[]) => List[]
  archived?: (lists: List[]) => List[]
  hidden?: (lists: List[]) => List[]
  hiddenIds?: (ids: string[]) => string[]
}

export const byPosition = (a: List, b: List) => a.position - b.position

/**
 * Paso 1 del patrón optimista (`onMutate`): cancela las consultas de listas en vuelo (una
 * respuesta vieja pisaría el cambio), guarda la foto y escribe en la caché lo que esperamos que
 * pase. La pantalla se repinta al instante, antes de que conteste Supabase.
 */
export async function applyOptimistic(
  queryClient: QueryClient,
  change: ListsChange,
): Promise<ListsSnapshot> {
  await queryClient.cancelQueries({ queryKey: queryKeys.lists.all })
  const snapshot: ListsSnapshot = {
    active: queryClient.getQueryData<List[]>(queryKeys.lists.all),
    archived: queryClient.getQueryData<List[]>(queryKeys.lists.archived),
    hidden: queryClient.getQueryData<List[]>(queryKeys.lists.hidden),
    hiddenIds: queryClient.getQueryData<string[]>(queryKeys.lists.hiddenIds),
  }
  const { active, archived, hidden, hiddenIds } = change
  if (active && snapshot.active)
    queryClient.setQueryData(queryKeys.lists.all, active(snapshot.active))
  if (archived && snapshot.archived) {
    queryClient.setQueryData(queryKeys.lists.archived, archived(snapshot.archived))
  }
  if (hidden && snapshot.hidden) {
    queryClient.setQueryData(queryKeys.lists.hidden, hidden(snapshot.hidden))
  }
  if (hiddenIds)
    queryClient.setQueryData(queryKeys.lists.hiddenIds, hiddenIds(snapshot.hiddenIds ?? []))
  return snapshot
}

/** Paso 3 (`onError`): deja la caché como estaba y avisa. */
export function rollback(
  queryClient: QueryClient,
  snapshot: ListsSnapshot | undefined,
  message: string,
) {
  if (snapshot) {
    queryClient.setQueryData(queryKeys.lists.all, snapshot.active)
    queryClient.setQueryData(queryKeys.lists.archived, snapshot.archived)
    if (snapshot.hidden) queryClient.setQueryData(queryKeys.lists.hidden, snapshot.hidden)
    queryClient.setQueryData(queryKeys.lists.hiddenIds, snapshot.hiddenIds)
  }
  toast.error(message)
}

/** Una lista que cambia, en la caché de las ocultas: la misma, con el cambio. */
export const patchList = (id: string, patch: (list: List) => List) => (lists: List[]) =>
  lists.map((list) => (list.id === id ? patch(list) : list))

/** Paso 4 (`onSettled`): pase lo que pase, vuelve a pedir las listas para quedarse con la verdad. */
export function refetchLists(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: queryKeys.lists.all })
}
const REORDER_KEY = ['lists', 'order'] as const

/**
 * Ordenar las listas a mano (2.9, diseño 14, I1 y D5): en Inicio y en el sidebar, al momento y
 * también sin red: espera, y se envía al volver aunque la app se cierre antes (2.10). En fila, y la
 * verdad del servidor se pide al terminar la última: si no, una respuesta a medias haría parpadear
 * el orden.
 */
export const reorderListsMutation = durableMutation(REORDER_KEY, (queryClient) => ({
  ...WAITS_FOR_NETWORK,
  scope: { id: 'lists-order' },
  mutationFn: (changes: Positioned[]) => updateListPositions(changes),
  onMutate: (changes) =>
    applyOptimistic(queryClient, {
      active: (lists) => withPositions(lists, changes).sort(byPosition),
      // Las ocultas también se ordenan, entre ellas, en su pantalla.
      hidden: (lists) => withPositions(lists, changes).sort(byPosition),
    }),
  onError: (error, _changes, snapshot) => {
    rollback(queryClient, snapshot, `No se ha podido guardar el orden. ${errorMessage(error)}`)
  },
  onSettled: () => {
    if (queryClient.isMutating({ mutationKey: REORDER_KEY }) > 1) return
    return refetchLists(queryClient)
  },
}))

const VIEW_KEY = ['lists', 'view'] as const

/**
 * «Lista · Agenda» (5.5, diseño 25, B10 y D5): la lista recuerda cómo se ve. Al momento y también
 * sin red, como el orden: espera y se envía al volver.
 */
export const listViewMutation = durableMutation(VIEW_KEY, (queryClient) => ({
  ...WAITS_FOR_NETWORK,
  scope: { id: 'lists-view' },
  mutationFn: ({ listId, view }: { listId: string; view: ListView }) =>
    updateListView(listId, view),
  onMutate: ({ listId, view }) =>
    applyOptimistic(queryClient, {
      active: patchList(listId, (list) => ({ ...list, view })),
      hidden: patchList(listId, (list) => ({ ...list, view })),
    }),
  onError: (error, _change, snapshot) => {
    rollback(queryClient, snapshot, `No se ha podido guardar la vista. ${errorMessage(error)}`)
  },
  onSettled: () => {
    if (queryClient.isMutating({ mutationKey: VIEW_KEY }) > 1) return
    return refetchLists(queryClient)
  },
}))

/** Las mutaciones de listas que se registran en el QueryClient (2.10). */
export const listMutations = [reorderListsMutation, listViewMutation]
