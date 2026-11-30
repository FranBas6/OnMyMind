import { useEffect } from 'react'

const APP = 'OnMyMind'

/**
 * El título de la pestaña (QA H37): «Supermercado · OnMyMind», «Hoy · OnMyMind». Sin título, o al
 * salir de la pantalla, vuelve a «OnMyMind». Así se distinguen las pestañas y el historial.
 */
export function useDocumentTitle(title: string | null | undefined): void {
  useEffect(() => {
    const name = title?.trim()
    document.title = name ? `${name} · ${APP}` : APP
    return () => {
      document.title = APP
    }
  }, [title])
}
