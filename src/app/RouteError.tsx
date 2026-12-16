import { Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { CloudOff } from 'lucide-react'
import { useEffect } from 'react'

import { EmptyState } from '@/components/feedback/EmptyState'
import { reportError } from '@/lib/errors/report'

/**
 * Lo que se ve cuando algo falla al pintar una pantalla (QA H20; texto aprobado por Fran,
 * 2026-11-30), en vez de la pantalla de error de TanStack Router, en inglés. Dentro de las rutas
 * privadas se pinta en el hueco de la pantalla: la barra lateral y la de abajo siguen, para irse
 * a otra parte. «Reintentar» vuelve a pintar la pantalla y a pedir sus datos.
 */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  useEffect(() => {
    // En la consola, para quien depure; al usuario no se le enseña el detalle técnico.
    console.error(error)
    reportError(error, 'screen')
  }, [error])

  return (
    <div role="alert">
      <EmptyState
        icon={CloudOff}
        titleAs="h1"
        title="Algo ha fallado"
        description="No se ha podido cargar esta pantalla. Inténtalo de nuevo en un momento."
      >
        <button
          type="button"
          onClick={() => {
            reset()
            void router.invalidate()
          }}
          className="h-12 rounded-[14px] bg-primary px-6 font-display text-[15px] font-bold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Reintentar
        </button>
        <Link
          to="/"
          onClick={() => {
            reset()
          }}
          className="flex h-11 items-center rounded-[14px] px-4 text-[15px] font-semibold text-primary outline-none hover:text-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Volver a Inicio
        </Link>
      </EmptyState>
    </div>
  )
}
