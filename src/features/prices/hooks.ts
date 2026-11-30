import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'

import { useCurrentUser } from '@/features/profile'
import { useDurableMutation } from '@/lib/query/mutations'
import { queryKeys } from '@/lib/query/queryKeys'

import { fetchPriceAlerts, fetchPriceDrops, fetchPriceHistory, fetchSavings } from './api'
import { setPriceAlertMutation } from './mutations'

/**
 * El histórico de una compra. Va en la clave con el precio de ahora: al cambiar, se vuelve a
 * pedir, y mientras tanto `chartData` ya pinta el precio nuevo al final de la línea.
 */
export function usePriceHistory(itemId: string, priceCents: number | null, enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.prices(itemId), priceCents],
    queryFn: () => fetchPriceHistory(itemId),
    enabled,
    placeholderData: (previous) => previous,
    staleTime: 5 * 60 * 1000,
  })
}

/** «Ahorrado» (diseño 16, C1): se pide al abrir Perfil. */
export function useSavings() {
  return useQuery({ queryKey: queryKeys.savings, queryFn: fetchSavings, staleTime: 60 * 1000 })
}

/** Las compras en las que pediste «Avisarme si baja» (3.8). */
export function usePriceAlerts() {
  return useQuery({ queryKey: queryKeys.priceAlerts, queryFn: fetchPriceAlerts })
}

/** Si pediste el aviso de esta compra. */
export function usePriceAlert(itemId: string): boolean {
  return usePriceAlerts().data?.includes(itemId) ?? false
}

export function useSetPriceAlert() {
  const user = useCurrentUser()
  const { mutate } = useDurableMutation(setPriceAlertMutation)
  return useCallback(
    (itemId: string, on: boolean) => {
      mutate({ itemId, userId: user.id, on })
    },
    [mutate, user.id],
  )
}

/** «Bajaron esta mañana» (diseño 22, N3): se pide cada vez que se abre la hoja. */
export function usePriceDrops(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.priceDrops,
    queryFn: fetchPriceDrops,
    enabled,
    staleTime: 0,
  })
}
