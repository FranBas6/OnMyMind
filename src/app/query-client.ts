import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

// Directo a cada módulo de mutaciones y no por el índice de su feature (QA H32): esto se carga al
// arrancar, también en el acceso, y el índice arrastraría toda la interfaz de la feature.
import { itemMutations } from '@/features/items/hooks/useItemMutations'
import { listMutations } from '@/features/lists/mutations'
import { priceMutations } from '@/features/prices/mutations'
import { profileMutations } from '@/features/profile/hooks/useProfileMutations'
import { reminderMutations } from '@/features/reminders/hooks/useReminders'
import { reportQueryError } from '@/lib/errors/report'

/**
 * Las mutaciones que se pueden enviar después de cerrar la app (2.10): su función queda registrada
 * con `setMutationDefaults` antes de restaurar la cola guardada, que es cuando se buscan.
 */
const DURABLE_MUTATIONS = [
  ...itemMutations,
  ...reminderMutations,
  ...listMutations,
  ...profileMutations,
  ...priceMutations,
]

/** De una clave, lo que es del código: `items`, `lists/order`. Lo demás son ids. */
const nameOf = (key: readonly unknown[] | undefined, parts: number) =>
  (key ?? ['sin-clave']).slice(0, parts).map(String).join('/')

export function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    // Lo que falla en la base o al leer lo que contesta solo se veía en la pantalla de quien lo
    // sufría: también se avisa (plan 08, paso 7).
    queryCache: new QueryCache({
      onError: (error, query) => {
        reportQueryError(error, `consulta ${nameOf(query.queryKey, 1)}`)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        reportQueryError(error, `cambio ${nameOf(mutation.options.mutationKey, 2)}`)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
        // PWA: sirve primero la caché y no bloquea las queries cuando no hay red.
        networkMode: 'offlineFirst',
        // Con cambios por enviar no se vuelve a pedir lo que ya está en pantalla: la respuesta aún
        // no los tendría y lo optimista parpadearía (al abrir la app con la cola guardada, sobre
        // todo). Cuando terminan, cada mutación pide lo suyo. Lo que no está en caché se pide igual.
        refetchOnMount: () => queryClient.isMutating() === 0,
        refetchOnWindowFocus: () => queryClient.isMutating() === 0,
      },
      mutations: {
        networkMode: 'offlineFirst',
      },
    },
  })
  for (const mutation of DURABLE_MUTATIONS) mutation.register(queryClient)
  return queryClient
}
