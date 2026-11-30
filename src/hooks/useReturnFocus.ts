import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'

import { MAIN_CONTENT_ID } from '@/components/layout/mainContent'

/**
 * Lo último que tuvo el foco, contando una opción de menú como el botón que abrió ese menú: al
 * elegir «Borrar», el menú desaparece y con él la opción; Radix devolvía el foco ahí y caía en
 * `BODY` (QA H26). Se apunta en cada `focusin`, mientras el menú aún existe.
 */
let lastFocused: HTMLElement | null = null
let tracking = false

function menuTrigger(element: HTMLElement): HTMLElement | null {
  const menu = element.closest('[role="menu"]')
  if (!menu?.id) return null
  const trigger = document.querySelector(`[aria-controls="${CSS.escape(menu.id)}"]`)
  return trigger instanceof HTMLElement ? trigger : null
}

function track() {
  if (tracking) return
  tracking = true
  document.addEventListener(
    'focusin',
    (event) => {
      if (!(event.target instanceof HTMLElement) || event.target === document.body) return
      lastFocused = menuTrigger(event.target) ?? event.target
    },
    true,
  )
}

/** A quién devolver el foco al cerrar algo que se abre ahora. */
function returnTarget(): HTMLElement | null {
  const active = document.activeElement
  if (active instanceof HTMLElement && active !== document.body) {
    return menuTrigger(active) ?? active
  }
  return lastFocused
}

/**
 * Para el `onCloseAutoFocus` de un diálogo de Radix (QA H26): al abrirse (`open`), apunta quién lo
 * abrió; al cerrarse, le devuelve el foco o, si ya no está (la lista que se acaba de borrar), al
 * contenido principal. Nunca a `BODY`, donde quien usa el teclado pierde su sitio.
 *
 * Si lo de dentro se enfoca solo al montarse (el campo de la captura), al abrir ya es tarde para
 * saber de dónde venía: quien lo abre llama antes a `remember()`.
 */
export function useReturnFocus(open: boolean) {
  const target = useRef<HTMLElement | null>(null)
  const remembered = useRef(false)
  track()
  useLayoutEffect(() => {
    if (open && !remembered.current) target.current = returnTarget()
    if (!open) remembered.current = false
  }, [open])
  const remember = useCallback(() => {
    target.current = returnTarget()
    remembered.current = true
  }, [])
  const onCloseAutoFocus = useCallback((event: Event) => {
    event.preventDefault()
    const element = target.current
    target.current = null
    const destination = element?.isConnected ? element : document.getElementById(MAIN_CONTENT_ID)
    destination?.focus()
  }, [])
  return useMemo(() => ({ remember, onCloseAutoFocus }), [remember, onCloseAutoFocus])
}
