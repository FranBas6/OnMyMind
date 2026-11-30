import { useEffect, useRef } from 'react'

/**
 * Llama a `flush` en cuanto la página se esconde (pasar a otra app o pestaña, el selector de apps
 * del iPhone) o se cierra o recarga. Para lo que se guarda solo tras un rato sin teclear: lo
 * escrito en ese rato no se pierde (QA H24). Se escucha en la fase de captura de `window`, así que
 * llega antes que el volcado de la caché a IndexedDB, que escucha en `document`.
 */
export function useFlushOnHide(flush: () => void) {
  const latest = useRef(flush)

  useEffect(() => {
    latest.current = flush
  })

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') latest.current()
    }
    const onPageHide = () => {
      latest.current()
    }
    window.addEventListener('visibilitychange', onVisibility, { capture: true })
    window.addEventListener('pagehide', onPageHide, { capture: true })
    return () => {
      window.removeEventListener('visibilitychange', onVisibility, { capture: true })
      window.removeEventListener('pagehide', onPageHide, { capture: true })
    }
  }, [])
}
