import { Check, Plus, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { useCurrentUser, useProfile, useUpdateSettings } from '@/features/profile'
import { useLayoutMode } from '@/hooks/useLayoutMode'
import { shortcutKey } from '@/lib/device/device'

import { showsWelcome } from '../welcome'

/**
 * «Así funciona» (QA H04, diseño 31, B1–B3): encima de «En mente» en Inicio, tres líneas con los
 * iconos de la app. La X la cierra para siempre en la cuenta (`settings.welcome_dismissed`). En
 * escritorio, tres columnas y la primera habla del botón del sidebar y del atajo.
 */
export function WelcomeCard() {
  const user = useCurrentUser()
  const profile = useProfile()
  const updateSettings = useUpdateSettings()
  const layout = useLayoutMode()

  if (!profile.data || !showsWelcome(user.created_at, profile.data.settings.welcomeDismissed)) {
    return null
  }

  return (
    <section
      aria-labelledby="welcome-title"
      className="flex flex-col gap-3 rounded-3xl border border-border-soft bg-card py-4 pr-2 pl-[18px] shadow-card"
    >
      <div className="flex items-center gap-2.5">
        <h2
          id="welcome-title"
          className="flex-1 font-display text-lg font-extrabold tracking-[-0.02em]"
        >
          Así funciona
        </h2>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => {
            updateSettings.mutate({ welcomeDismissed: true })
          }}
          className="-my-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-fill focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden size={18} strokeWidth={2.2} />
        </button>
      </div>

      <ul className="flex flex-col gap-2.5 pr-3 md:grid md:grid-cols-3 md:gap-4">
        <WelcomeLine
          icon={
            <span className="grid size-7 place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus size={16} strokeWidth={2.4} />
            </span>
          }
        >
          {layout === 'desktop'
            ? `Pulsa «¿Qué tienes en mente?» o ${shortcutKey()}⇧Espacio y apunta algo en segundos.`
            : 'Toca el botón + y apunta algo en segundos.'}
        </WelcomeLine>
        <WelcomeLine
          icon={
            <span className="grid size-7 place-items-center rounded-[9px] bg-brand-tint">
              <img src="/logos/svg/omm-mark.svg" alt="" className="size-[15px] dark:hidden" />
              <img
                src="/logos/svg/omm-mark-dark.svg"
                alt=""
                className="hidden size-[15px] dark:block"
              />
            </span>
          }
        >
          Si no eliges lista, cae en «En mente».
        </WelcomeLine>
        <WelcomeLine
          icon={
            <span className="grid size-7 place-items-center rounded-[9px] bg-fill text-muted-foreground">
              <Check size={13} strokeWidth={3.2} />
            </span>
          }
        >
          Luego lo ordenas cuando quieras. O nunca.
        </WelcomeLine>
      </ul>
    </section>
  )
}

function WelcomeLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-[15px] leading-[1.4]">
      <span aria-hidden className="shrink-0">
        {icon}
      </span>
      <span>{children}</span>
    </li>
  )
}
