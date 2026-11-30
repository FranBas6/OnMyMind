import { Link } from '@tanstack/react-router'
import { ChevronLeft, SearchX, Users, type LucideIcon } from 'lucide-react'

import { goneCopy } from '../copy'
import { useDeparture } from '../hooks/useSharing'

/**
 * Una lista que ya no está, abierta. Si era compartida contigo (diseño 20, M9 y M10): te quitaron,
 * o quien la creó la borró o la archivó; lo dice y lleva a tus listas. (Si la acabas de quitar tú,
 * la ruta lleva antes a Inicio: `wasJustRemoved`.) Y si no hay nada que contar (un enlace viejo, una lista que no existe o de otra persona), «Esta lista
 * no existe» (QA H34, texto aprobado por Fran el 2026-11-30), en vez de llevar a Inicio en silencio.
 */
export function GoneList({ listId }: { listId: string }) {
  const departure = useDeparture(listId, true)
  if (departure.isPending) return null
  if (!departure.data) return <MissingList />
  const { title, text } = goneCopy(departure.data)
  return <GoneScreen icon={Users} title={title} text={text} />
}

/**
 * Una lista que no existe o que no compartes (QA H34), también con una dirección mal escrita
 * (`/lists/no-es-un-uuid`, QA H47): la consulta falla y no hay nada que contar.
 */
export function MissingList() {
  return (
    <GoneScreen
      icon={SearchX}
      title="Esta lista no existe"
      text="Puede que la hayan borrado o que no esté compartida contigo."
    />
  )
}

function GoneScreen({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon
  title: string
  text: string
}) {
  return (
    <div className="flex min-h-[70dvh] flex-col">
      <Link
        to="/"
        className="-ml-1 flex h-11 items-center gap-1 self-start rounded-xl pr-2 text-[15px] font-semibold text-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <ChevronLeft aria-hidden className="size-5" strokeWidth={2.4} />
        Listas
      </Link>
      <div className="m-auto flex max-w-[340px] flex-col items-center py-10 text-center">
        <span className="grid size-[72px] place-items-center rounded-[22px] bg-fill text-muted-foreground">
          <Icon aria-hidden className="size-7" strokeWidth={2} />
        </span>
        <h1 className="mt-5 font-display text-2xl leading-tight font-extrabold tracking-[-0.02em]">
          {title}
        </h1>
        <p className="mt-2.5 text-[15px] leading-normal text-muted-foreground">{text}</p>
        <Link
          to="/"
          className="mt-6 flex h-12 items-center justify-center rounded-2xl bg-primary px-8 font-display text-base font-bold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Ir a mis listas
        </Link>
      </div>
    </div>
  )
}
