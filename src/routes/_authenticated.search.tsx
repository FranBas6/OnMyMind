import { onlineManager } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'
import { z } from 'zod'

// Lo que usa el `loader` va directo a la lógica (QA H32): el índice de una feature arrastra toda
// su interfaz, y lo del `loader` no se parte con la pantalla: lo cargaría hasta el acceso.
import { archivedListsQueryOptions, listsQueryOptions } from '@/features/lists/queries'
import { SearchView } from '@/features/search'
import { allItemsQueryOptions } from '@/features/search/queries'
import { useStackedOpen } from '@/hooks/useStackedOpen'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

/**
 * `?q=` precarga la búsqueda (un enlace o el campo del sidebar); `?item=` abre un resultado en su
 * detalle sin salir de Buscar. Un `q` vacío no se escribe en la URL.
 */
const searchSchema = z.object({
  q: z.string().max(200).optional().catch(undefined),
  item: z.uuid().optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/search')({
  validateSearch: searchSchema,
  // En móvil la pantalla es el campo de búsqueda: sin el + de captura (diseño 08).
  staticData: { noFab: true },
  // Pide todo en paralelo antes de pintar; sin red no se espera y se busca en lo que haya en
  // caché. Escribir o abrir un resultado cambia la URL, pero no vuelve a cargar nada.
  loaderDeps: () => ({}),
  loader: async ({ context: { queryClient } }) => {
    if (!onlineManager.isOnline()) return
    await Promise.all([
      queryClient.query(listsQueryOptions).catch(() => undefined),
      queryClient.query(archivedListsQueryOptions).catch(() => undefined),
      queryClient.query(allItemsQueryOptions).catch(() => undefined),
    ])
  },
  component: SearchPage,
})

/** Buscar (pantalla 13): compone la vista de `features/search`. */
function SearchPage() {
  useDocumentTitle('Buscar')
  const { q, item } = Route.useSearch()
  const navigate = Route.useNavigate()
  // Escribir y abrir o cerrar un resultado no apilan historial.
  const setQuery = useCallback(
    (query: string) => {
      void navigate({
        search: (previous) => ({ ...previous, q: query.trim() ? query : undefined }),
        replace: true,
      })
    },
    [navigate],
  )
  // Abrir apila y «atrás» cierra (QA H25).
  const openItem = useStackedOpen(
    item,
    useCallback(
      (itemId: string | undefined, replace: boolean) => {
        void navigate({ search: (previous) => ({ ...previous, item: itemId }), replace })
      },
      [navigate],
    ),
  )
  return (
    <SearchView query={q ?? ''} onQueryChange={setQuery} openItemId={item} onOpenItem={openItem} />
  )
}
