import { ChevronRight, House, List, Plus, Search, ShoppingCart, Sun, User } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/**
 * La maqueta de Inicio de la portada (QA H01, diseño 31): un teléfono hecho con las piezas de la
 * app, con datos de ejemplo fijos. Es decorativa: no se toca ni la lee un lector de pantalla. En
 * móvil, a 0.72 y fundida hacia abajo; en escritorio, a 0.8 y entera.
 */
export function HomeMockup() {
  return (
    <div
      aria-hidden
      inert
      className="relative h-[420px] overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)] select-none md:h-[640px] md:[mask-image:none]"
    >
      <div className="absolute top-0 left-1/2 h-[800px] w-[390px] origin-top -translate-x-1/2 scale-[0.72] overflow-hidden rounded-[44px] border border-border bg-background shadow-[0_24px_60px_rgb(28_27_34/0.08)] md:scale-[0.8] dark:shadow-[0_24px_60px_rgb(0_0_0/0.3)]">
        <div className="flex h-[54px] items-end px-8 pb-2 text-[15px] font-semibold">9:41</div>

        <div className="flex flex-col gap-4 px-5 pt-3">
          <div>
            <p className="text-[13px] text-muted-foreground">Viernes, 20 de noviembre</p>
            <p className="font-display text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em]">
              Mis listas
            </p>
          </div>

          <div className="flex h-[92px] items-center justify-between rounded-3xl bg-inbox-card px-[22px] text-white shadow-inbox-card">
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-[11.5px] font-bold tracking-[0.06em] uppercase opacity-85">
                <img src="/logos/svg/omm-mark-white.svg" alt="" className="size-[13px]" />
                Fijada
              </span>
              <span className="font-display text-[23px] font-extrabold tracking-[-0.02em]">
                En mente
              </span>
              <span className="text-sm opacity-90">3 cosas sin ordenar</span>
            </div>
            <ChevronRight size={20} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ListCard color="bg-list-coral" icon={<House size={19} />} name="Casa">
              4 pendientes
            </ListCard>
            <ListCard color="bg-list-blue" icon={<ShoppingCart size={19} />} name="Compras">
              5 pendientes · 49,80 €
            </ListCard>
          </div>

          <Row mark={<span className="size-[22px] rounded-full border-2 border-control" />}>
            <span className="text-[15px] font-medium">Llamar al fontanero</span>
            <span className="mt-[3px] text-xs font-semibold text-muted-foreground">
              Mañana · 10:00
            </span>
          </Row>
          <Row
            mark={<span className="size-[22px] rounded-[7px] border-2 border-control" />}
            trailing={<span className="font-display text-[15px] font-extrabold">4,99&nbsp;€</span>}
          >
            <span className="text-[15px] font-medium">Pilas AA</span>
            <span className="mt-[3px] text-xs font-semibold text-muted-foreground">Compras</span>
          </Row>
        </div>

        <span className="absolute right-5 bottom-[100px] grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-fab">
          <Plus size={26} strokeWidth={2.4} />
        </span>

        <div className="absolute inset-x-0 bottom-0 grid h-[84px] grid-cols-4 border-t border-border-soft bg-card px-2 pt-2.5">
          {[
            { icon: List, label: 'Listas', active: true },
            { icon: Sun, label: 'Hoy' },
            { icon: Search, label: 'Buscar' },
            { icon: User, label: 'Perfil' },
          ].map(({ icon: Icon, label, active }) => (
            <span
              key={label}
              className={cn(
                'flex flex-col items-center gap-1 text-[11px] font-semibold',
                active ? 'text-primary' : 'text-subtle-foreground',
              )}
            >
              <Icon size={22} strokeWidth={2} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function ListCard({
  color,
  icon,
  name,
  children,
}: {
  color: string
  icon: ReactNode
  name: string
  children: ReactNode
}) {
  return (
    <div className="flex h-[120px] flex-col justify-between rounded-[22px] border border-border-soft bg-card p-3.5">
      <div className="flex items-start justify-between">
        <span
          className={cn('grid size-[38px] place-items-center rounded-[13px] text-white', color)}
        >
          {icon}
        </span>
        <span className="flex gap-[3px] pt-1.5">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1 rounded-full bg-subtle-foreground" />
          ))}
        </span>
      </div>
      <div>
        <p className="font-display text-[17px] font-extrabold tracking-[-0.02em]">{name}</p>
        <p className="text-[13px] whitespace-nowrap text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

function Row({
  mark,
  trailing,
  children,
}: {
  mark: ReactNode
  trailing?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 rounded-[18px] border border-border-soft bg-card px-3.5 py-2.5">
      {mark}
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      {trailing}
    </div>
  )
}
