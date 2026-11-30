import { Link } from '@tanstack/react-router'

import { cn } from '@/lib/utils'

import { LEGAL_PAGES } from '../legal'

/**
 * «Aviso legal · Privacidad · Términos» (QA H38 y H10): al pie del acceso, del registro, de Perfil
 * y de las propias páginas legales. Pequeño y en gris, como el resto de los pies.
 */
export function LegalLinks({ className }: { className?: string }) {
  const pages = Object.values(LEGAL_PAGES)
  return (
    <nav
      aria-label="Información legal"
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-1 text-[13px] text-subtle-foreground',
        className,
      )}
    >
      {pages.map((page, index) => (
        <span key={page.to} className="flex items-center gap-x-1">
          {index > 0 && <span aria-hidden>·</span>}
          <Link
            to={page.to}
            className="inline-flex min-h-6 items-center rounded-md px-1 underline-offset-2 outline-none hover:text-muted-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {page.label}
          </Link>
        </span>
      ))}
    </nav>
  )
}
