import { useMediaQuery } from './useMediaQuery'

/**
 * Los tres anchos de la app (06 §Layout):
 * - `mobile` (< 768 px): una columna, barra inferior y hojas desde abajo.
 * - `compact` (768–1099 px, un iPad en vertical o una ventana mediana): barra lateral plegada a
 *   iconos de 72 px, y la ficha y el calendario de Hoy por encima, no en una tercera columna
 *   (QA H45: con las tres columnas, el centro se quedaba en 141 px a 768).
 * - `desktop` (≥ 1100 px): barra lateral entera y panel derecho en su columna.
 */
export type LayoutMode = 'mobile' | 'compact' | 'desktop'

export const COMPACT_MIN_PX = 768
export const DESKTOP_MIN_PX = 1100

export function useLayoutMode(): LayoutMode {
  const atLeastCompact = useMediaQuery(`(min-width: ${String(COMPACT_MIN_PX)}px)`)
  const atLeastDesktop = useMediaQuery(`(min-width: ${String(DESKTOP_MIN_PX)}px)`)
  if (!atLeastCompact) return 'mobile'
  return atLeastDesktop ? 'desktop' : 'compact'
}
