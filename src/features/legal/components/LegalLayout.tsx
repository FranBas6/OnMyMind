import { Link, useRouter } from '@tanstack/react-router'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

import { useDocumentTitle } from '@/hooks/useDocumentTitle'

import { LEGAL } from '../legal'
import { LegalLinks } from './LegalLinks'

interface LegalLayoutProps {
  title: string
  children: ReactNode
}

/**
 * Una página legal (QA H38): para leer, con o sin sesión, sin la navegación de la app. La marca
 * arriba, «‹ Volver» (a donde estabas o, si se entró directo, a la app), el título, la fecha y el
 * texto a 680 px. Al pie, las otras dos páginas.
 */
export function LegalLayout({ title, children }: LegalLayoutProps) {
  useDocumentTitle(title)
  const router = useRouter()
  const canGoBack = router.history.length > 1

  return (
    <div className="min-h-dvh bg-background pt-[calc(env(safe-area-inset-top)+1.5rem)] pr-[max(env(safe-area-inset-right),1.25rem)] pb-[max(env(safe-area-inset-bottom),2.5rem)] pl-[max(env(safe-area-inset-left),1.25rem)] text-foreground md:py-12">
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6">
        <div className="flex items-center justify-between">
          {canGoBack ? (
            <button
              type="button"
              onClick={() => {
                router.history.back()
              }}
              className="-ml-1 flex h-11 items-center gap-1 rounded-xl pr-2 text-[15px] font-semibold text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronLeft aria-hidden className="size-5" strokeWidth={2.4} />
              Volver
            </button>
          ) : (
            <Link
              to="/"
              className="-ml-1 flex h-11 items-center gap-1 rounded-xl pr-2 text-[15px] font-semibold text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronLeft aria-hidden className="size-5" strokeWidth={2.4} />
              OnMyMind
            </Link>
          )}
          <img src="/logos/svg/omm-mark.svg" alt="" className="size-8 dark:hidden" />
          <img src="/logos/svg/omm-mark-dark.svg" alt="" className="hidden size-8 dark:block" />
        </div>

        <main className="flex flex-col gap-5">
          <header className="flex flex-col gap-1.5">
            <h1 className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.02em]">
              {title}
            </h1>
            <p className="text-[13px] text-subtle-foreground">
              Última actualización: {LEGAL.updated}
            </p>
          </header>
          <div className="flex flex-col gap-4 text-[15px] leading-relaxed text-muted-foreground [&_a]:font-semibold [&_a]:text-primary [&_code]:rounded-md [&_code]:bg-fill [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px] [&_code]:[overflow-wrap:anywhere] [&_code]:text-foreground [&_h2]:mt-3 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_pre]:rounded-xl [&_pre]:bg-fill [&_pre]:px-4 [&_pre]:py-3 [&_pre]:whitespace-pre-wrap [&_pre_code]:p-0 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
            {children}
          </div>
        </main>

        <footer className="mt-4 border-t border-border-soft pt-5">
          <LegalLinks />
        </footer>
      </div>
    </div>
  )
}
