import { useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Pause, Play, WifiOff } from 'lucide-react'
import type { ReactNode } from 'react'

import { formatDuration } from '@/features/voice'
import { useOnline } from '@/hooks/useOnline'
import { cn } from '@/lib/utils'

import { retryOutbox } from './outbox'
import { toggleAudio, usePlayer } from './player'
import { useAudioUrl, type ShownAudio } from './useItemAudios'

/** Sin medidas (el navegador no dejó), unas ondas cualquiera: solo dicen que es un audio. */
const PLAIN_PEAKS = [30, 55, 40, 80, 35, 60, 25, 70, 45, 90, 30, 50]

/**
 * Las ondas de la fila (diseño 32, L1 y L2): 76 px, en gris, y en índigo lo que ya ha sonado. No
 * dicen nada que no diga la duración, así que no existen para los lectores de pantalla.
 */
export function Waveform({
  peaks,
  progress,
  count = 20,
  className,
}: {
  peaks: readonly number[]
  progress: number
  /** Cuántas: 20 en la fila, más en la ficha. */
  count?: number
  className?: string
}) {
  const shown = peaks.length > 0 ? peaks : PLAIN_PEAKS
  const bars = Array.from({ length: count }, (_, index) => {
    const start = Math.floor((index * shown.length) / count)
    const end = Math.max(start + 1, Math.floor(((index + 1) * shown.length) / count))
    return Math.max(...shown.slice(start, end))
  })
  return (
    <span
      aria-hidden
      className={cn('flex h-4 w-[76px] shrink-0 items-center justify-between', className)}
    >
      {bars.map((peak, index) => (
        <span
          key={index}
          style={{ height: `${String(Math.max(12, peak))}%` }}
          className={cn(
            count > 20 ? 'w-[2.5px]' : 'w-[1.8px]',
            'shrink-0 rounded-full',
            index / count < progress ? 'bg-primary' : 'bg-control',
          )}
        />
      ))}
    </span>
  )
}

/** El botón redondo de escuchar, en el sitio de la hoja de una nota (36 px; se toca en 44). */
export function RowPlayButton({ shown, title }: { shown: ShownAudio; title: string }) {
  const { id, playing } = usePlayer()
  const { url, needsNetwork } = useAudioUrl(shown)
  const on = id === shown.audio.id && playing
  const Icon = on ? Pause : Play
  return (
    <button
      type="button"
      aria-label={`${on ? 'Pausar' : 'Escuchar'} «${title}»`}
      disabled={url === null || (needsNetwork && !on)}
      onClick={() => {
        if (url !== null) toggleAudio(shown.audio.id, url)
      }}
      className={cn(
        'relative z-10 -ml-1.5 grid size-9 shrink-0 place-items-center self-center rounded-full outline-none before:absolute before:-inset-1 before:content-[""] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60',
        on
          ? 'bg-primary text-primary-foreground hover:bg-primary-hover'
          : 'bg-brand-tint text-primary-strong hover:bg-primary hover:text-primary-foreground',
      )}
    >
      <Icon aria-hidden className={cn('size-4 fill-current', !on && 'ml-0.5')} strokeWidth={0} />
    </button>
  )
}

/**
 * La línea del audio bajo el título (L1–L4): las ondas, la duración (sonando, «0:12 / 0:42») y cómo
 * va la subida o, si ya está, el resto de la nota.
 */
export function RowAudioLine({ shown, rest }: { shown: ShownAudio; rest?: ReactNode }) {
  const { id, playing, timeMs, failedId } = usePlayer()
  const { needsNetwork } = useAudioUrl(shown)
  const { audio } = shown
  const loaded = id === audio.id && (playing || timeMs > 0)
  const detail =
    failedId === audio.id ? (
      'No se puede escuchar ahora'
    ) : shown.pending ? (
      <UploadState shown={shown} />
    ) : needsNetwork ? (
      <>
        <WifiOff aria-hidden className="size-3" strokeWidth={2.4} />
        Necesita conexión
      </>
    ) : (
      rest
    )
  return (
    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] leading-[1.4] font-medium text-muted-foreground">
      <Waveform peaks={audio.peaks} progress={loaded ? timeMs / audio.durationMs : 0} />
      <span className="shrink-0 tabular-nums">
        <span className="sr-only">Audio de </span>
        {loaded && (
          <>
            <span className="text-primary">{formatDuration(timeMs)}</span>
            {' / '}
          </>
        )}
        {formatDuration(audio.durationMs)}
      </span>
      {detail && (
        <>
          <span aria-hidden>·</span>
          <span className="flex min-w-0 items-center gap-1 truncate">{detail}</span>
        </>
      )}
    </div>
  )
}

export function UploadState({ shown: { pending } }: { shown: ShownAudio }) {
  const queryClient = useQueryClient()
  const online = useOnline()
  if (!pending) return null
  if (pending.status === 'error' || pending.status === 'full') {
    return (
      <>
        <span className="truncate text-error">
          {pending.status === 'full' ? 'Sin espacio para audios' : 'No se pudo subir'}
        </span>
        <button
          type="button"
          onClick={() => {
            retryOutbox(queryClient, pending.audio.id)
          }}
          className="relative z-10 shrink-0 rounded font-bold text-primary outline-none before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Reintentar
        </button>
      </>
    )
  }
  if (!online) {
    return (
      <>
        <WifiOff aria-hidden className="size-3 shrink-0" strokeWidth={2.4} />
        <span className="truncate">Pendiente de subir</span>
      </>
    )
  }
  return (
    <>
      <ArrowUp aria-hidden className="size-3 shrink-0" strokeWidth={2.4} />
      Subiendo…
    </>
  )
}
