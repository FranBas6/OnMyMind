import { Link, useRouterState } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'

import { cn } from '@/lib/utils'

import { useProfile } from '../hooks/useProfile'
import { ProfileAvatar } from './ProfileAvatar'

/**
 * Pie del sidebar (diseño 09, D1): tu avatar y tu nombre, que abren Perfil. Se marca en índigo
 * estando en él. Es, con el avatar de Inicio, la entrada a Perfil en escritorio. Plegado (la barra
 * de iconos de 768–1099 px, QA H45), solo el avatar.
 */
export function ProfileLink({ compact = false }: { compact?: boolean }) {
  const profile = useProfile()
  const active = useRouterState({ select: (state) => state.location.pathname === '/profile' })
  const name = profile.data?.displayName ?? ''

  if (compact) {
    return (
      <Link
        to="/profile"
        aria-label="Perfil"
        aria-current={active ? 'page' : undefined}
        className={cn(
          'grid size-12 place-items-center rounded-[14px] border bg-card outline-none hover:border-control focus-visible:ring-[3px] focus-visible:ring-ring/50',
          active ? 'border-primary' : 'border-border',
        )}
      >
        <ProfileAvatar name={name} size="sm" />
      </Link>
    )
  }

  return (
    <Link
      to="/profile"
      aria-label="Perfil"
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-12 shrink-0 items-center gap-2.5 rounded-[14px] border bg-card px-2.5 text-[15px] font-semibold outline-none hover:border-control focus-visible:ring-[3px] focus-visible:ring-ring/50',
        active ? 'border-primary text-primary' : 'border-border',
      )}
    >
      <ProfileAvatar name={name} size="sm" />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <ChevronRight aria-hidden className="size-4 text-subtle-foreground" />
    </Link>
  )
}
