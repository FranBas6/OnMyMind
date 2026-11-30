import { Link } from '@tanstack/react-router'
import { Inbox, WifiOff, Zap, type LucideIcon } from 'lucide-react'

import { LegalLinks } from '@/features/legal'

import { HomeMockup } from './HomeMockup'

const FEATURES: readonly { icon: LucideIcon; text: string }[] = [
  { icon: Zap, text: 'Apunta tareas, la compra y planes en segundos.' },
  { icon: Inbox, text: 'Lo que no sabes dónde va cae en «En mente». Lo ordenas luego, o nunca.' },
  { icon: WifiOff, text: 'Funciona sin cobertura y se instala como una app.' },
]

const buttonClassName =
  'inline-flex h-13 items-center justify-center rounded-[16px] font-display text-base font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

/**
 * La portada de quien llega sin cuenta (QA H01, diseño 31, P1–P3): qué es, las dos acciones y una
 * maqueta de Inicio. En móvil, una columna con las acciones antes de la maqueta, para verlas sin
 * desplazar; en escritorio, el texto a la izquierda y la maqueta a la derecha.
 */
export function GuestLanding() {
  return (
    <div className="flex min-h-dvh flex-col bg-background pt-[calc(env(safe-area-inset-top)+1.75rem)] pr-[max(env(safe-area-inset-right),1.5rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)] pl-[max(env(safe-area-inset-left),1.5rem)] text-foreground md:px-16 md:pt-10 md:pb-3">
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col gap-[26px] md:grid md:max-w-[1040px] md:grid-cols-[minmax(0,1fr)_440px] md:items-center md:gap-18">
        <div className="flex flex-col gap-[26px] md:gap-[30px]">
          <header className="flex flex-col items-center gap-3 text-center md:items-start md:gap-[30px] md:text-left">
            <div className="flex flex-col items-center gap-3 md:flex-row md:gap-3.5">
              <img
                src="/logos/svg/omm-mark.svg"
                alt=""
                className="size-18 md:size-14 dark:hidden"
              />
              <img
                src="/logos/svg/omm-mark-dark.svg"
                alt=""
                className="hidden size-18 md:size-14 dark:block"
              />
              <p className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.03em] md:text-2xl">
                OnMyMind
              </p>
            </div>
            <h1 className="mt-1.5 font-display text-[34px] leading-[1.1] font-extrabold tracking-[-0.03em] md:mt-0 md:text-[56px] md:leading-[1.05] md:tracking-[-0.035em]">
              Sácalo de la cabeza.
            </h1>
          </header>

          <ul className="flex flex-col gap-[18px] md:gap-4">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-brand-tint text-primary">
                  <Icon aria-hidden size={19} strokeWidth={2.1} />
                </span>
                <span className="pt-2 text-base leading-[1.45] text-pretty">{text}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-2.5 md:gap-3">
            <div className="flex flex-col gap-2.5 md:flex-row">
              <Link
                to="/login"
                search={{ mode: 'signup' }}
                className={`${buttonClassName} bg-primary text-primary-foreground hover:bg-primary-hover md:w-[200px]`}
              >
                Crear cuenta
              </Link>
              <Link
                to="/login"
                className={`${buttonClassName} border-[1.5px] border-button-border bg-card text-foreground hover:bg-fill md:w-[200px]`}
              >
                Ya tengo cuenta
              </Link>
            </div>
            <p className="text-center text-sm text-muted-foreground md:text-left">
              Es gratis. Solo necesitas un email o tu cuenta de Google.
            </p>
          </div>
        </div>

        <HomeMockup />
      </main>

      <LegalLinks className="mt-[26px] md:mt-6" />
    </div>
  )
}
