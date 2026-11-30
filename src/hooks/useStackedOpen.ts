import { useRouter } from '@tanstack/react-router'
import { useCallback, useEffect, useRef } from 'react'

/**
 * Abrir y cerrar algo que vive en la URL (`?item=`) como lo espera el botón «atrás» (QA H25):
 * abrirlo con todo cerrado apila una entrada, así que «atrás» (el gesto, el botón de Android) lo
 * cierra en vez de sacarte de la pantalla; pasar de uno a otro la reemplaza, para no llenar el
 * historial en el panel de escritorio; y cerrarlo vuelve atrás si se abrió aquí. Si se llegó ya
 * abierto (un enlace, un aviso, recargar), cerrar lo quita sin salir de la app.
 *
 * `go` cambia la URL: el valor nuevo y si reemplaza la entrada.
 */
export function useStackedOpen(
  current: string | undefined,
  go: (value: string | undefined, replace: boolean) => void,
): (value: string | undefined) => void {
  const router = useRouter()
  const pushed = useRef(false)
  // Cerrado por «atrás» (o por cualquier otro camino): lo apilado ya no está.
  useEffect(() => {
    if (current === undefined) pushed.current = false
  }, [current])

  return useCallback(
    (value: string | undefined) => {
      if (value === undefined) {
        if (pushed.current) {
          pushed.current = false
          router.history.back()
          return
        }
        go(undefined, true)
        return
      }
      if (current === undefined) {
        pushed.current = true
        go(value, false)
        return
      }
      go(value, true)
    },
    [current, go, router],
  )
}
