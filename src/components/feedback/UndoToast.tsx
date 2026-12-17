import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface UndoToastProps {
  /** Sin él, solo el texto (el aviso de versión nueva en móvil, diseño 10). */
  icon?: LucideIcon
  message: string
  /** Por defecto, «Deshacer». */
  actionLabel?: string
  /** Una frase entera, en varias líneas si hace falta, en vez de cortarla. */
  long?: boolean
  /** Sin él, el aviso solo informa («Contraseña cambiada»). */
  onUndo?: () => void
}

/**
 * Aviso de 48 px (radio 14, `toast`) tras una acción que se puede deshacer: archivar una lista,
 * borrar un ítem. Abajo, sobre la barra en móvil y a 32 px en escritorio. Sin `onUndo`, el mismo
 * aviso sin «Deshacer».
 */
export function UndoToast({
  icon: Icon,
  message,
  actionLabel = 'Deshacer',
  onUndo,
  long = false,
}: UndoToastProps) {
  return (
    <div
      className={cn(
        'flex w-full items-center gap-[18px] rounded-[14px] bg-toast px-[18px] text-sm font-medium text-toast-foreground shadow-toast md:min-w-[360px]',
        long ? 'min-h-12 py-3 leading-[1.35]' : 'h-12 whitespace-nowrap',
      )}
    >
      {Icon && <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />}
      <span className={long ? undefined : 'truncate'}>{message}</span>
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="ml-auto shrink-0 font-bold whitespace-nowrap text-toast-action outline-none hover:underline focus-visible:underline"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
