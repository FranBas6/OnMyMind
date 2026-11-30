import { toast } from 'sonner'

import { errorMessage } from '@/lib/query/errors'
import { durableMutation, WAITS_FOR_NETWORK } from '@/lib/query/mutations'
import { queryKeys } from '@/lib/query/queryKeys'

import { setPriceAlert } from './api'

// Aparte de los hooks: el QueryClient la registra al arrancar, también en el acceso, y desde aquí
// no arrastra ninguna pantalla (QA H32).

interface PriceAlertChange {
  itemId: string
  userId: string
  on: boolean
}

/**
 * «Avisarme si baja»: se ve al momento y, sin red, espera en la cola (2.10), también con la app
 * cerrada. Si el servidor dice que no, vuelve atrás.
 */
export const setPriceAlertMutation = durableMutation(['prices', 'alert'], (queryClient) => ({
  ...WAITS_FOR_NETWORK,
  mutationFn: ({ itemId, userId, on }: PriceAlertChange) => setPriceAlert(itemId, userId, on),
  onMutate: async ({ itemId, on }: PriceAlertChange) => {
    await queryClient.cancelQueries({ queryKey: queryKeys.priceAlerts })
    const previous = queryClient.getQueryData<string[]>(queryKeys.priceAlerts)
    queryClient.setQueryData<string[]>(queryKeys.priceAlerts, (ids = []) =>
      on ? [...new Set([...ids, itemId])] : ids.filter((id) => id !== itemId),
    )
    return { previous }
  },
  onError: (
    error: Error,
    _change: PriceAlertChange,
    context: { previous: string[] | undefined } | undefined,
  ) => {
    queryClient.setQueryData(queryKeys.priceAlerts, context?.previous)
    toast.error(`No se ha podido guardar el aviso. ${errorMessage(error)}`)
  },
  onSettled: () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.priceAlerts })
  },
}))

/** Las mutaciones de precios que se registran en el QueryClient (2.10). */
export const priceMutations = [setPriceAlertMutation]
