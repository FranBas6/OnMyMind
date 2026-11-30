import { Link } from '@tanstack/react-router'
import { SearchX } from 'lucide-react'

import { EmptyState } from '@/components/feedback/EmptyState'

/**
 * Una dirección que no lleva a ninguna parte (QA H33, texto aprobado por Fran, 2026-11-30), en vez
 * del «Not Found» del router, en inglés y sin salida. Con sesión, dentro de la app (la ruta
 * comodín `_authenticated.$`), con la barra lateral y la de abajo.
 */
export function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      titleAs="h1"
      title="Esta página no existe"
      description="Puede que el enlace esté mal o que ya no exista."
    >
      <Link
        to="/"
        className="flex h-12 items-center rounded-[14px] bg-primary px-6 font-display text-[15px] font-bold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Volver a Inicio
      </Link>
    </EmptyState>
  )
}
