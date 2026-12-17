import { useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Link, useNavigate, useRouter, useRouterState } from '@tanstack/react-router'
import { Archive, Inbox, Mic, Plus, Search, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react'

import { ListIcon } from '@/features/lists'
import { useCapture } from '@/features/capture'
import {
  ARCHIVED_SECTION_ID,
  ListContextMenu,
  ListsDnd,
  useArchivedLists,
  useListActions,
  useListDrag,
  useLists,
  waitingCount,
  type List,
} from '@/features/lists'
import { ProfileLink } from '@/features/profile'
import { canRecord } from '@/features/voice'
import { focusSearchField, SidebarSearchField } from '@/features/search'
import { useTodayCount } from '@/features/today'
import { SidebarSharedIcon } from '@/features/sharing'
import { OfflineBanner } from '@/components/feedback/OfflineBanner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { shortcutKey } from '@/lib/device/device'

import { isDestinationActive } from './navigation'

/**
 * Sidebar de escritorio (diseño, pantalla D1): marca, buscador (⌘K), accesos a «En mente» y
 * «Hoy» (con lo que queda por hacer hoy), «Mis listas» con su color y contador, la mención de las
 * archivadas, «+ Nueva lista» y, al pie, tu avatar, que abre Perfil (diseño 09).
 */
export function Sidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const lists = useLists()
  const archived = useArchivedLists()
  const archivedCount = archived.data?.length ?? 0
  const { openCreate } = useListActions()
  const capture = useCapture()
  const todayCount = useTodayCount()
  const inbox = lists.data?.inbox
  const [talk] = useState(canRecord)
  useSearchShortcut()

  return (
    <aside className="sticky top-0 flex h-dvh flex-col gap-[22px] overflow-y-auto border-r border-border-soft bg-secondary px-4 py-6">
      {/* La marca lleva a Inicio (diseño 03 Inicio). */}
      <Link
        to="/"
        aria-label="OnMyMind, Inicio"
        className="flex items-center gap-2.5 self-start rounded-xl px-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <img src="/logos/svg/omm-mark.svg" alt="" className="size-7 dark:hidden" />
        <img src="/logos/svg/omm-mark-dark.svg" alt="" className="hidden size-7 dark:block" />
        <span className="font-display text-lg font-extrabold tracking-[-0.02em]">OnMyMind</span>
      </Link>

      {/* La entrada visible de la captura: el único botón relleno del sidebar (diseño 07, D1). */}
      <div className="flex shrink-0 gap-1.5">
        <button
          type="button"
          title={`${shortcutKey()}⇧␣`}
          onClick={() => {
            capture.open()
          }}
          className="flex h-12 min-w-0 flex-1 items-center gap-1.5 rounded-[14px] bg-primary px-2.5 font-display text-[12.5px] font-bold whitespace-nowrap text-primary-foreground shadow-fab outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus aria-hidden className="size-4" strokeWidth={2.4} />
          <span className="truncate">¿Qué tienes en mente?</span>
          {!talk && (
            <kbd className="ml-auto rounded-[5px] bg-white/20 px-1.5 py-0.5 font-sans text-[10px] font-semibold">
              {shortcutKey()}⇧␣
            </kbd>
          )}
        </button>
        {/* Grabar sin pasar por el campo (plan 09, diseño 32, D1). */}
        {talk && (
          <button
            type="button"
            aria-label="Grabar una nota de voz"
            onClick={() => {
              capture.open({ record: true })
            }}
            className="grid h-12 w-11 shrink-0 place-items-center rounded-[14px] bg-brand-tint text-primary-strong outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Mic aria-hidden className="size-5" strokeWidth={2.2} />
          </button>
        )}
      </div>

      <SidebarSearchField />

      <nav aria-label="Accesos" className="flex flex-col gap-0.5">
        {inbox && (
          <SidebarLink
            to="/lists/$listId"
            params={{ listId: inbox.id }}
            icon={Inbox}
            active={pathname === `/lists/${inbox.id}`}
            count={waitingCount(inbox)}
          >
            {inbox.name}
          </SidebarLink>
        )}
        <SidebarLink
          to="/today"
          icon={Sun}
          active={isDestinationActive('/today', pathname)}
          count={todayCount}
        >
          Hoy
        </SidebarLink>
      </nav>

      <section aria-labelledby="sidebar-lists" className="flex flex-col gap-0.5">
        <h2
          id="sidebar-lists"
          className="px-3 pb-2 font-sans text-xs font-bold tracking-[0.06em] text-subtle-foreground uppercase"
        >
          Mis listas
        </h2>
        {/* Se ordenan arrastrando (2.9, diseño 14, D5); «Archivadas» no se mueve. */}
        <ListsDnd
          lists={lists.data?.lists ?? []}
          strategy={verticalListSortingStrategy}
          renderLifted={(list) => <SidebarListRow list={list} lifted />}
        >
          <ul className="flex flex-col gap-0.5">
            {lists.data?.lists.map((list) => (
              <SortableSidebarList
                key={list.id}
                list={list}
                // También dentro de una de sus sublistas (diseño 12, D5).
                active={
                  pathname === `/lists/${list.id}` || pathname.startsWith(`/lists/${list.id}/`)
                }
              />
            ))}
          </ul>
        </ListsDnd>
        {/* Las archivadas se mencionan en gris, sin contar como lista (diseño 04 Listas, D8). */}
        {archivedCount > 0 && (
          <Link
            to="/"
            hash={ARCHIVED_SECTION_ID}
            className="mt-1.5 flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-subtle-foreground outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Archive aria-hidden className="size-[18px]" strokeWidth={2} />
            Archivadas
            <Count value={archivedCount} />
          </Link>
        )}
      </section>

      <div className="mt-auto flex flex-col gap-0.5">
        {/* Sin red, al pie, sobre «+ Nueva lista» (diseño 10, D1). */}
        <OfflineBanner variant="sidebar" />
        <button
          type="button"
          onClick={() => {
            openCreate()
          }}
          className="flex h-11 shrink-0 items-center gap-3 rounded-[14px] px-3 text-[15px] font-semibold text-primary outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus aria-hidden className="size-[18px]" />
          Nueva lista
        </button>
        <ProfileLink />
      </div>
    </aside>
  )
}

/**
 * La barra plegada de los anchos intermedios, 768–1099 px (06 §Layout, «Ancho intermedio»; QA
 * H45): iconos de 72 px con su nombre en un *tooltip* al pasar el ratón o con el teclado. Arriba la
 * marca, la captura, Buscar, «En mente» y «Hoy» con lo que tienen; después cada lista con su
 * cuadrado; abajo «Nueva lista» y tu avatar. Sin arrastrar listas ni las archivadas: eso, en la
 * barra entera o en Inicio.
 */
export function CompactSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const lists = useLists()
  const { openCreate } = useListActions()
  const capture = useCapture()
  const todayCount = useTodayCount()
  const inbox = lists.data?.inbox
  useSearchShortcut()

  return (
    <aside className="sticky top-0 flex h-dvh w-[72px] flex-col items-center gap-3 overflow-y-auto border-r border-border-soft bg-secondary py-5">
      <IconTip label="Inicio">
        <Link
          to="/"
          aria-label="OnMyMind, Inicio"
          className="grid size-11 place-items-center rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <img src="/logos/svg/omm-mark.svg" alt="" className="size-7 dark:hidden" />
          <img src="/logos/svg/omm-mark-dark.svg" alt="" className="hidden size-7 dark:block" />
        </Link>
      </IconTip>

      <IconTip label={`¿Qué tienes en mente? (${shortcutKey()}⇧␣)`}>
        <button
          type="button"
          aria-label="¿Qué tienes en mente?"
          onClick={() => {
            capture.open()
          }}
          className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-primary text-primary-foreground shadow-fab outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus aria-hidden className="size-5" strokeWidth={2.4} />
        </button>
      </IconTip>

      <nav aria-label="Accesos" className="flex flex-col items-center gap-1">
        <CompactLink
          to="/search"
          label="Buscar"
          tip={`Buscar (${shortcutKey()}K)`}
          icon={Search}
          active={isDestinationActive('/search', pathname)}
        />
        {inbox && (
          <CompactLink
            to="/lists/$listId"
            params={{ listId: inbox.id }}
            label={inbox.name}
            icon={Inbox}
            active={pathname === `/lists/${inbox.id}`}
            count={waitingCount(inbox)}
          />
        )}
        <CompactLink
          to="/today"
          label="Hoy"
          icon={Sun}
          active={isDestinationActive('/today', pathname)}
          count={todayCount}
        />
      </nav>

      <div aria-hidden className="h-px w-8 shrink-0 bg-border-soft" />

      <nav aria-label="Mis listas" className="flex flex-col items-center gap-1">
        {lists.data?.lists.map((list) => {
          const active =
            pathname === `/lists/${list.id}` || pathname.startsWith(`/lists/${list.id}/`)
          return (
            <IconTip key={list.id} label={list.name}>
              <Link
                to="/lists/$listId"
                params={{ listId: list.id }}
                aria-label={list.name}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative grid size-11 place-items-center rounded-xl outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  active && 'bg-card',
                )}
              >
                <ListIcon name={list.name} color={list.color} icon={list.icon} size="side" />
                {list.counters.pending > 0 && <CompactBadge value={list.counters.pending} />}
              </Link>
            </IconTip>
          )
        })}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-2 pt-2">
        <IconTip label="Nueva lista">
          <button
            type="button"
            aria-label="Nueva lista"
            onClick={() => {
              openCreate()
            }}
            className="grid size-11 place-items-center rounded-xl text-primary outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Plus aria-hidden className="size-5" />
          </button>
        </IconTip>
        <IconTip label="Perfil">
          <span>
            <ProfileLink compact />
          </span>
        </IconTip>
      </div>
    </aside>
  )
}

type CompactLinkProps = (
  | { to: '/today' | '/search'; params?: never }
  | { to: '/lists/$listId'; params: { listId: string } }
) & {
  label: string
  /** Lo que dice el *tooltip*, si es más que el nombre (el atajo de Buscar). */
  tip?: string
  icon: LucideIcon
  active: boolean
  count?: number
}

function CompactLink({ to, params, label, tip, icon: Icon, active, count }: CompactLinkProps) {
  return (
    <IconTip label={tip ?? label}>
      <Link
        {...(params ? { to, params } : { to })}
        aria-label={count ? `${label}, ${String(count)}` : label}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative grid size-11 place-items-center rounded-xl outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50',
          active ? 'bg-card text-primary' : 'text-foreground',
        )}
      >
        <Icon aria-hidden className="size-5" />
        {count !== undefined && count > 0 && <CompactBadge value={count} />}
      </Link>
    </IconTip>
  )
}

/** El número de lo pendiente, pequeño en la esquina del icono. */
function CompactBadge({ value }: { value: number }) {
  return (
    <span
      aria-hidden
      className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-primary-foreground"
    >
      {value > 99 ? '99+' : value}
    </span>
  )
}

/** El nombre de un icono de la barra plegada, a la derecha. */
function IconTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/** Una lista de «Mis listas», que se ordena arrastrándola con el ratón (diseño 14, D5). */
function SortableSidebarList({ list, active }: { list: List; active: boolean }) {
  const drag = useListDrag()
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: list.id,
    data: { label: list.name },
  })
  // dnd-kit lo da como `Function`: el manejador de su sensor de ratón.
  const onMouseDown = listeners?.onMouseDown as ((event: SyntheticEvent) => void) | undefined
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'rounded-xl',
        isDragging && 'border border-dashed border-primary/50 bg-brand-tint',
      )}
    >
      <ListContextMenu list={list}>
        <Link
          to="/lists/$listId"
          params={{ listId: list.id }}
          aria-current={active ? 'page' : undefined}
          onMouseDown={onMouseDown}
          onClickCapture={(event) => {
            if (drag?.swallowsClick()) {
              event.preventDefault()
              event.stopPropagation()
            }
          }}
          className={cn(
            'flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50',
            active && 'bg-card',
            drag?.settledId === list.id && 'bg-brand-tint',
            isDragging && 'invisible',
          )}
        >
          <SidebarListRow list={list} />
        </Link>
      </ListContextMenu>
    </li>
  )
}

/** Lo de dentro de la fila de una lista; levantada, en una tarjeta con sombra (D5). */
function SidebarListRow({ list, lifted = false }: { list: List; lifted?: boolean }) {
  const content = (
    <>
      {/* Su cuadrado, con el icono, el emoji o la inicial (diseño 28, E3). */}
      <ListIcon name={list.name} color={list.color} icon={list.icon} size="side" />
      <span className="truncate">{list.name}</span>
      <SidebarSharedIcon list={list} />
      {/* Solo lo pendiente; una lista con solo notas, sin número (diseño 25, D6). */}
      {list.counters.pending > 0 && <Count value={list.counters.pending} />}
    </>
  )
  if (!lifted) return content
  return (
    <div className="flex h-11 cursor-grabbing items-center gap-3 rounded-xl border border-border-soft bg-card px-3 text-[15px] font-medium shadow-lift">
      {content}
    </div>
  )
}

type SidebarLinkProps = (
  { to: '/today'; params?: never } | { to: '/lists/$listId'; params: { listId: string } }
) & {
  icon: LucideIcon
  active: boolean
  count?: number
  children: ReactNode
}

function SidebarLink({ to, params, icon: Icon, active, count, children }: SidebarLinkProps) {
  return (
    <Link
      {...(params ? { to, params } : { to })}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/50',
        active ? 'font-semibold text-primary' : 'font-medium',
      )}
    >
      <Icon aria-hidden className="size-[18px]" />
      <span className="truncate">{children}</span>
      {count !== undefined && <Count value={count} />}
    </Link>
  )
}

function Count({ value }: { value: number }) {
  return <span className="ml-auto text-[13px] font-normal text-subtle-foreground">{value}</span>
}

/**
 * ⌘K (Ctrl+K fuera de Mac) lleva a Buscar desde cualquier pantalla de escritorio, con el foco en
 * su campo grande (diseño 08, D1); ya en Buscar, solo le devuelve el foco.
 */
function useSearchShortcut() {
  const navigate = useNavigate()
  const router = useRouter()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        if (router.state.location.pathname === '/search') focusSearchField()
        else void navigate({ to: '/search' }).then(focusSearchField)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [navigate, router])
}
