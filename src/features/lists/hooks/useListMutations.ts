import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { copyItemAudio, copyItemFile, copyItemPhoto, schedulePhotoCleanup } from '@/features/items'
import { errorMessage } from '@/lib/query/errors'
import { useDurableMutation } from '@/lib/query/mutations'
import { queryKeys } from '@/lib/query/queryKeys'

import {
  archiveList,
  createList,
  deleteList,
  duplicateList,
  hideList,
  showList,
  unarchiveList,
  updateList,
} from '../api'
import type { ListFormValues } from '../schemas'
import type { List } from '../types'
import {
  applyOptimistic,
  byPosition,
  listViewMutation,
  patchList,
  refetchLists,
  reorderListsMutation,
  rollback,
} from '../mutations'

/**
 * Archivar (optimista): la tarjeta sale de Inicio y del sidebar al instante y entra en la
 * sección de archivadas; si Supabase falla, vuelve a su sitio.
 */
export function useArchiveList() {
  const queryClient = useQueryClient()
  return useMutation({
    // Paso 2: la llamada real.
    mutationFn: (list: List) => archiveList(list.id),
    onMutate: (list) =>
      applyOptimistic(
        queryClient,
        // Una oculta se queda en «Listas ocultas», abajo, con las archivadas de allí.
        list.hidden
          ? { hidden: patchList(list.id, (item) => ({ ...item, archivedAt: new Date() })) }
          : {
              active: (lists) => lists.filter((item) => item.id !== list.id),
              archived: (lists) => [list, ...lists],
            },
      ),
    onError: (error, _list, snapshot) => {
      rollback(queryClient, snapshot, `No se ha podido archivar. ${errorMessage(error)}`)
    },
    onSettled: () => refetchLists(queryClient),
  })
}

/** Desarchivar (optimista): vuelve a Inicio en su posición de siempre. */
export function useUnarchiveList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (list: List) => unarchiveList(list.id),
    onMutate: (list) =>
      applyOptimistic(
        queryClient,
        list.hidden
          ? { hidden: patchList(list.id, (item) => ({ ...item, archivedAt: null })) }
          : {
              active: (lists) => [...lists, { ...list, archivedAt: null }].sort(byPosition),
              archived: (lists) => lists.filter((item) => item.id !== list.id),
            },
      ),
    onError: (error, _list, snapshot) => {
      rollback(queryClient, snapshot, `No se ha podido desarchivar. ${errorMessage(error)}`)
    },
    onSettled: () => refetchLists(queryClient),
  })
}

/** Borrar (optimista, tras la confirmación): desaparece de donde esté; si falla, vuelve. */
export function useDeleteList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (list: List) => deleteList(list.id),
    onMutate: (list) =>
      applyOptimistic(queryClient, {
        active: (lists) => lists.filter((item) => item.id !== list.id),
        archived: (lists) => lists.filter((item) => item.id !== list.id),
        hidden: (lists) => lists.filter((item) => item.id !== list.id),
        hiddenIds: (ids) => ids.filter((id) => id !== list.id),
      }),
    onError: (error, _list, snapshot) => {
      rollback(queryClient, snapshot, `No se ha podido borrar. ${errorMessage(error)}`)
    },
    // Las fotos de sus ítems se quedan sin nadie que las use (2.8).
    onSuccess: () => {
      schedulePhotoCleanup()
    },
    onSettled: () => refetchLists(queryClient),
  })
}

export function useReorderLists() {
  return useDurableMutation(reorderListsMutation)
}

export function useUpdateListView() {
  return useDurableMutation(listViewMutation)
}

/**
 * «Ocultar» (5.8, diseño 27, D1): sale de Inicio y del sidebar al momento, y lo de dentro de Hoy y
 * Buscar al volver a pedirlos. Hace falta conexión, como archivar. Si era la lista por defecto de
 * la captura, la base la deja en «En mente»: el perfil se vuelve a pedir.
 */
export function useHideList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (list: List) => hideList(list.id),
    onMutate: (list) =>
      applyOptimistic(queryClient, {
        active: (lists) => lists.filter((item) => item.id !== list.id),
        archived: (lists) => lists.filter((item) => item.id !== list.id),
        hidden: (lists) => [...lists, { ...list, hidden: true }].sort(byPosition),
        hiddenIds: (ids) => [...ids.filter((id) => id !== list.id), list.id],
      }),
    onError: (error, _list, snapshot) => {
      rollback(queryClient, snapshot, `No se ha podido ocultar. ${errorMessage(error)}`)
    },
    onSettled: () =>
      Promise.all([
        refetchLists(queryClient),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.profile() }),
      ]),
  })
}

/** «Mostrar» (D5b): vuelve a Inicio y al sidebar en su sitio de antes. */
export function useShowList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (list: List) => showList(list.id),
    onMutate: (list) => {
      const shown = { ...list, hidden: false }
      return applyOptimistic(
        queryClient,
        list.archivedAt
          ? {
              archived: (lists) => [shown, ...lists],
              hidden: (lists) => lists.filter((item) => item.id !== list.id),
              hiddenIds: (ids) => ids.filter((id) => id !== list.id),
            }
          : {
              active: (lists) => [...lists, shown].sort(byPosition),
              hidden: (lists) => lists.filter((item) => item.id !== list.id),
              hiddenIds: (ids) => ids.filter((id) => id !== list.id),
            },
      )
    },
    onError: (error, _list, snapshot) => {
      rollback(queryClient, snapshot, `No se ha podido mostrar. ${errorMessage(error)}`)
    },
    onSettled: () =>
      Promise.all([
        refetchLists(queryClient),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
      ]),
  })
}

/** Posición para una lista nueva: la mayor de todas (también archivadas) + 1000. */
export function nextListPosition(queryClient: QueryClient): number {
  const all = [
    ...(queryClient.getQueryData<List[]>(queryKeys.lists.all) ?? []),
    ...(queryClient.getQueryData<List[]>(queryKeys.lists.archived) ?? []),
  ]
  return Math.max(0, ...all.map((list) => list.position)) + 1000
}

/**
 * Crear (no optimista, como pide el diseño 04 Listas: el formulario espera en «Creando…» y enseña
 * el error del servidor sin cerrarse). Al confirmar, la lista entra en la caché y se refresca.
 */
export function useCreateList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: ListFormValues) => createList(values, nextListPosition(queryClient)),
    onSuccess: (created) => {
      queryClient.setQueryData<List[]>(queryKeys.lists.all, (lists) =>
        lists ? [...lists, created].sort(byPosition) : lists,
      )
    },
    onSettled: () => refetchLists(queryClient),
  })
}

/** Editar (no optimista, mismo motivo que crear). */
export function useUpdateList() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ list, values }: { list: List; values: ListFormValues }) =>
      updateList(list.id, values),
    onSuccess: (_result, { list, values }) => {
      const patch = (lists: List[] | undefined) =>
        lists?.map((item) =>
          item.id === list.id
            ? {
                ...item,
                name: values.name.trim(),
                color: values.color,
                ...(values.icon !== undefined && { icon: values.icon }),
              }
            : item,
        )
      queryClient.setQueryData<List[]>(queryKeys.lists.all, patch)
      queryClient.setQueryData<List[]>(queryKeys.lists.archived, patch)
      queryClient.setQueryData<List[]>(queryKeys.lists.hidden, patch)
    },
    onSettled: () => refetchLists(queryClient),
  })
}

/**
 * Duplicar una lista (4.4, diseño 23, C). Hace falta conexión: es una sola llamada a la base, que
 * hace la copia entera o nada, así que no se guarda para luego. Después, en segundo plano, se
 * copian las fotos y los documentos subidos (6.2); el que no se pueda copiar deja ese ítem sin él.
 */
export function useDuplicateList() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'online',
    mutationFn: ({ list, name }: { list: List; name: string }) => duplicateList(list.id, name),
    onSuccess: (copy) => {
      if (copy.photos.length + copy.files.length + copy.audios.length === 0) return
      void Promise.allSettled([
        ...copy.photos.map((photo) => copyItemPhoto(photo.itemId, photo.path, photo.position)),
        ...copy.files.map((file) => copyItemFile(file)),
        ...copy.audios.map((audio) => copyItemAudio(audio)),
      ]).then(() =>
        queryClient.invalidateQueries({ queryKey: queryKeys.items.byList(copy.listId) }),
      )
    },
    onSettled: () => refetchLists(queryClient),
  })
}
