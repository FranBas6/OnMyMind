import { Mic, MicOff, Phone, Square, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { useMediaQuery } from '@/hooks/useMediaQuery'
import { thisDevice } from '@/lib/device/device'
import { cn } from '@/lib/utils'

import {
  CONFIRM_DISCARD_MS,
  formatDuration,
  MAX_RECORDING_MS,
  permissionHelp,
  WARNING_MS,
  type RecorderProblem,
} from './recorder'
import type { Recorder } from './useRecorder'

/** Tocar dos veces «Hablar» no guarda una grabación vacía: «Guardar» sale en el mismo sitio. */
const DOUBLE_TAP_MS = 500

const focusRing = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'
const grayButton = cn(
  'flex items-center justify-center gap-2 rounded-2xl bg-fill px-5 text-[15px] font-semibold text-muted-foreground hover:text-foreground',
  focusRing,
)
const mainButton = cn(
  'flex items-center justify-center gap-2.5 rounded-2xl bg-primary px-5 font-display font-bold text-primary-foreground hover:bg-primary-hover',
  focusRing,
)

/**
 * Lo que se ve en la captura mientras se graba (plan 09, diseño 32, G1–G5, G8 y D2): pidiendo
 * permiso, grabando, cerca del final y preguntando antes de descartar. `children` es «Guardar en»,
 * que es el de la captura.
 */
export function RecordPanel({
  recorder,
  dialog,
  onWrite,
  writeLabels = ['Mejor escribo', 'Escribirlo'],
  children,
}: {
  recorder: Recorder
  dialog: boolean
  /** Cómo se dice «no grabar», pidiendo permiso y con un error. Desde una ficha no se escribe. */
  writeLabels?: readonly [string, string]
  /** «Mejor escribo» y «Escribirlo». */
  onWrite: () => void
  children: ReactNode
}) {
  const [confirming, setConfirming] = useState(false)
  const still = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { status, elapsedMs, levels, problem } = recorder

  if (problem) {
    return (
      <Problem
        problem={problem}
        onRetry={() => void recorder.start()}
        onWrite={onWrite}
        writeLabel={writeLabels[1]}
      />
    )
  }
  if (status === 'asking' || status === 'idle') {
    return (
      // Si ya hay permiso, se abre al momento: que no parpadee.
      <div className="flex animate-in flex-col items-center gap-2 pt-3 pb-6 text-center delay-300 duration-200 fill-mode-both fade-in">
        <Badge className="bg-brand-tint text-primary-strong">
          <Mic aria-hidden className="size-6" strokeWidth={2} />
        </Badge>
        <h2 className="mt-2 font-display text-xl font-extrabold tracking-[-0.02em]">
          Dale permiso al micrófono
        </h2>
        <p className="max-w-[320px] text-[15px] leading-normal text-muted-foreground">
          Solo se usa mientras grabas. Lo que digas se queda en tu nota.
        </p>
        <button type="button" onClick={onWrite} className={cn(grayButton, 'mt-2 h-12')}>
          {writeLabels[0]}
        </button>
      </div>
    )
  }

  const ending = elapsedMs >= WARNING_MS
  const paused = status === 'paused'
  return (
    <div className="flex flex-col gap-3.5 pb-4 md:pb-0">
      <div className="flex items-center justify-between text-[13px]">
        <span
          role="status"
          className={cn(
            'flex items-center gap-2 text-sm font-bold',
            paused ? 'text-muted-foreground' : 'text-error',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'size-2.5 rounded-full bg-current',
              !paused && 'motion-safe:animate-pulse',
            )}
          />
          {paused ? 'En pausa' : 'Grabando'}
        </span>
        <span className="text-muted-foreground">hasta {formatDuration(MAX_RECORDING_MS)}</span>
      </div>
      <p
        role="timer"
        aria-label={`Llevas ${formatDuration(elapsedMs)}`}
        className="text-center font-display text-[50px] leading-none font-extrabold tracking-[-0.03em] tabular-nums"
      >
        {formatDuration(elapsedMs)}
      </p>
      <LiveWave levels={levels} still={still} paused={paused} />
      {still && (
        <p className="flex h-4 items-center justify-center gap-1.5 text-[13px] text-muted-foreground">
          {(levels.at(-1) ?? 0) > 25 && (
            <>
              <Mic aria-hidden className="size-3.5 text-primary" strokeWidth={2.2} />
              Te oigo
            </>
          )}
        </p>
      )}
      {ending && (
        <div>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-fill">
            <div
              className="h-full rounded-full bg-error"
              style={{ width: `${String((elapsedMs / MAX_RECORDING_MS) * 100)}%` }}
            />
          </div>
          <p role="alert" className="mt-2 text-center text-sm">
            Quedan 30 segundos. Al llegar a {formatDuration(MAX_RECORDING_MS)} se guarda sola.
          </p>
        </div>
      )}
      {!confirming && children}
      {confirming ? (
        <div
          role="alertdialog"
          aria-label={`¿Descartar ${formatDuration(elapsedMs)} de grabación?`}
          className="rounded-[18px] bg-fill p-4"
        >
          <p className="font-bold">¿Descartar {formatDuration(elapsedMs)} de grabación?</p>
          <p className="mt-0.5 text-sm text-muted-foreground">No se podrá recuperar.</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => {
                setConfirming(false)
                recorder.resume()
              }}
              className={cn(mainButton, 'h-12 flex-1 text-[15px]')}
            >
              Seguir grabando
            </button>
            <button
              type="button"
              onClick={() => {
                recorder.stop('discard')
              }}
              className={cn(
                'h-12 flex-1 rounded-2xl border border-border bg-card px-3 text-[15px] font-bold text-error hover:bg-background',
                focusRing,
              )}
            >
              Sí, descartar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (elapsedMs > CONFIRM_DISCARD_MS) {
                recorder.pause()
                setConfirming(true)
              } else recorder.stop('discard')
            }}
            className={cn(grayButton, dialog ? 'h-11 rounded-[14px] px-4 text-sm' : 'h-14')}
          >
            <Trash2 aria-hidden className="size-[18px]" strokeWidth={2} />
            Descartar
          </button>
          {dialog && (
            <span className="flex-1 text-right text-[13px] text-subtle-foreground">
              ↩ guarda · Esc también guarda
            </span>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => {
              if (elapsedMs >= DOUBLE_TAP_MS) recorder.stop('save')
            }}
            className={cn(
              mainButton,
              dialog ? 'h-11 rounded-[14px] text-sm' : 'h-16 flex-1 rounded-[20px] text-lg',
            )}
          >
            <Square aria-hidden className="size-3.5 fill-current" strokeWidth={0} />
            Guardar
          </button>
        </div>
      )}
    </div>
  )
}

/** Las ondas en directo: lo último, a la derecha. Quietas con movimiento reducido. */
function LiveWave({
  levels,
  still,
  paused,
}: {
  levels: readonly number[]
  still: boolean
  paused: boolean
}) {
  const bars = Array.from({ length: 40 }, (_, index) =>
    still ? 35 + ((index * 37) % 50) : (levels[levels.length - 40 + index] ?? 0),
  )
  return (
    <div
      aria-hidden
      className={cn('flex h-[72px] items-center justify-center gap-[3px]', paused && 'opacity-40')}
    >
      {bars.map((level, index) => (
        <span
          key={index}
          style={{
            height: `${String(Math.max(6, level))}%`,
            opacity: 0.25 + (0.75 * (index + 1)) / 40,
          }}
          className="w-1 rounded-full bg-primary"
        />
      ))}
    </div>
  )
}

const PROBLEMS: Record<RecorderProblem, { title: string; text: string | null }> = {
  denied: { title: 'El micrófono no tiene permiso', text: null },
  busy: {
    title: 'El micrófono está ocupado',
    text: 'Lo está usando otra cosa, quizá una llamada. Cuando termine, prueba otra vez.',
  },
  missing: {
    title: 'No encontramos un micrófono',
    text: 'Este aparato no tiene micrófono, o no está conectado. Conecta uno y prueba otra vez.',
  },
  failed: {
    title: 'No se ha podido grabar',
    text: 'Algo ha fallado con el micrófono. Prueba otra vez.',
  },
}

/** El permiso y los errores (E1–E3, D5 y D6): qué pasa, qué hacer, y siempre se puede escribir. */
function Problem({
  problem,
  onRetry,
  onWrite,
  writeLabel,
}: {
  problem: RecorderProblem
  writeLabel: string
  onRetry: () => void
  onWrite: () => void
}) {
  const installed = useMediaQuery('(display-mode: standalone)')
  const Icon = problem === 'busy' ? Phone : MicOff
  const { title, text } = PROBLEMS[problem]
  return (
    <div role="alert" className="flex flex-col items-center gap-2 pt-3 pb-5 text-center md:pb-1">
      <Badge className="bg-fill text-muted-foreground">
        <Icon aria-hidden className="size-6" strokeWidth={2} />
      </Badge>
      <h2 className="mt-2 font-display text-xl font-extrabold tracking-[-0.02em]">{title}</h2>
      <p className="max-w-[360px] text-[15px] leading-normal text-muted-foreground">
        {text ?? permissionHelp(thisDevice(), installed)}
      </p>
      <div className="mt-3 flex w-full gap-2">
        <button
          type="button"
          onClick={onRetry}
          className={cn(grayButton, 'h-[52px] flex-1 text-foreground')}
        >
          Probar otra vez
        </button>
        <button
          type="button"
          onClick={onWrite}
          className={cn(mainButton, 'h-[52px] flex-1 text-[15px]')}
        >
          {writeLabel}
        </button>
      </div>
    </div>
  )
}

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={cn('grid size-16 place-items-center rounded-full', className)}>
      {children}
    </span>
  )
}
