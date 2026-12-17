import { useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Download, Ellipsis, Pause, Play, Plus, Trash2, WifiOff } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'

import { PersonInitial, personName, useListSharing } from '@/features/sharing'
import { canRecord, formatDuration } from '@/features/voice'
import { formatCaptureAge } from '@/lib/dates/date'
import { saveBlob } from '@/lib/device/download'
import { showUndoToast } from '@/lib/undoToast'
import { cn } from '@/lib/utils'

import { useAudioMutation } from '../hooks/useItemMutations'
import type { Item } from '../types'
import { audioFileName, MAX_AUDIOS } from './audios'
import { addToOutbox, knownAudioBlob, takeFromOutbox } from './outbox'
import { cycleRate, seekAudio, stopAudioOf, toggleAudio, usePlayer } from './player'
import { UploadState, Waveform } from './RowAudio'
import { useAudioUrl, type ShownAudio } from './useItemAudios'

const focusRing = 'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

/**
 * «Audios» en la ficha (plan 09, diseño 32, F1–F10 y D4): la caja de «Documentos» con el reproductor
 * de cada uno (escuchar, las ondas que se arrastran, la velocidad y su ···) y «Otro audio» al final;
 * con 5, una línea en su lugar. En una lista compartida dice quién grabó los de los demás.
 */
export function AudiosSection({
  item,
  audios,
  isDesktop,
  onRecord,
}: {
  item: Item
  audios: readonly ShownAudio[]
  isDesktop: boolean
  onRecord: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useAudioMutation()
  const full = audios.length >= MAX_AUDIOS

  // Quitar, con «Deshacer», que lo devuelve tal cual, también el que aún no se había subido.
  const remove = ({ audio, pending }: ShownAudio) => {
    stopAudioOf(audio.id)
    let restore = () => {
      mutation.mutate({ type: 'add', item, audio })
    }
    if (pending) {
      void takeFromOutbox(audio.id)
      restore = () => void addToOutbox(queryClient, item.id, audio, pending.data)
    } else mutation.mutate({ type: 'remove', item, audioId: audio.id })
    showUndoToast({
      icon: Trash2,
      message: 'Audio quitado',
      onUndo: () => {
        restore()
      },
    })
  }

  return (
    <section aria-label="Audios" className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h3 className="font-sans text-xs font-bold tracking-[0.06em] text-muted-foreground uppercase">
          Audios
        </h3>
        <span
          className={cn('text-xs', full ? 'font-bold text-foreground' : 'text-subtle-foreground')}
        >
          {audios.length} de {MAX_AUDIOS}
        </span>
      </div>
      <ul className="divide-y divide-border-soft overflow-hidden rounded-md border border-border-soft bg-background">
        {audios.map((shown, index) => (
          <AudioPlayer
            key={shown.audio.id}
            item={item}
            shown={shown}
            name={audios.length > 1 ? `Audio ${String(index + 1)}` : 'Audio'}
            isDesktop={isDesktop}
            onRemove={() => {
              remove(shown)
            }}
          />
        ))}
        {!full && canRecord() && (
          <li>
            <button
              type="button"
              onClick={onRecord}
              className={cn(
                'flex h-12 w-full items-center gap-2.5 px-4 text-[15px] font-semibold text-primary hover:text-primary-hover focus-visible:ring-inset',
                focusRing,
              )}
            >
              <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />
              Otro audio
            </button>
          </li>
        )}
      </ul>
      {full && (
        <p className="px-1 text-[13px] text-muted-foreground">
          Ya tiene {MAX_AUDIOS} audios. Quita uno para añadir otro.
        </p>
      )}
    </section>
  )
}

function AudioPlayer({
  item,
  shown,
  name,
  isDesktop,
  onRemove,
}: {
  item: Item
  shown: ShownAudio
  name: string
  isDesktop: boolean
  onRemove: () => void
}) {
  const { audio, pending } = shown
  const { id, playing, timeMs, failedId, rate } = usePlayer()
  const { url, needsNetwork } = useAudioUrl(shown)
  const { others } = useListSharing(item.listId)
  const author = others.find((person) => person.userId === audio.createdBy)
  const loaded = id === audio.id
  const on = loaded && playing
  const at = loaded ? Math.min(timeMs, audio.durationMs) : 0
  const blocked = url === null || (needsNetwork && !loaded)
  const Icon = on ? Pause : Play
  const rateText = `${String(rate).replace('.', ',')}×`

  return (
    <li className="flex items-center gap-3 py-2.5 pr-1 pl-3">
      <button
        type="button"
        aria-label={`${on ? 'Pausar' : 'Escuchar'}: ${name}`}
        disabled={blocked}
        onClick={() => {
          if (url !== null) toggleAudio(audio.id, url)
        }}
        className={cn(
          'grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-50',
          focusRing,
        )}
      >
        <Icon aria-hidden className={cn('size-5 fill-current', !on && 'ml-0.5')} strokeWidth={0} />
      </button>
      <div className="min-w-0 flex-1">
        {author && (
          <p className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <PersonInitial name={author.displayName} isOwner={author.isOwner} size="xs" />
            <span className="truncate">
              Lo grabó {personName(author.displayName)} · {formatCaptureAge(audio.recordedAt)},{' '}
              {format(audio.recordedAt, 'HH:mm')}
            </span>
          </p>
        )}
        {/* Las ondas son el avance: encima, un control de verdad, que también va con el teclado. */}
        <div className="relative h-8">
          <Waveform
            peaks={audio.peaks}
            progress={at / audio.durationMs}
            count={36}
            className="h-full w-full"
          />
          <input
            type="range"
            aria-label={`Avance: ${name}`}
            aria-valuetext={`${formatDuration(at)} de ${formatDuration(audio.durationMs)}`}
            min={0}
            max={audio.durationMs}
            step={100}
            value={at}
            disabled={blocked}
            data-vaul-no-drag
            onChange={(event) => {
              if (url !== null) seekAudio(audio.id, url, Number(event.target.value))
            }}
            className={cn(
              'absolute inset-0 size-full cursor-pointer touch-none appearance-none rounded bg-transparent disabled:cursor-default [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary',
              // El punto solo sale cuando ha empezado: si no, tapa la primera onda.
              at === 0 && '[&::-moz-range-thumb]:opacity-0 [&::-webkit-slider-thumb]:opacity-0',
              focusRing,
            )}
          />
        </div>
        <p className="flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
          <span className={cn(loaded && 'text-primary')}>{formatDuration(at)}</span>
          <span>{formatDuration(audio.durationMs)}</span>
        </p>
        {(pending ?? needsNetwork) || failedId === audio.id ? (
          <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted-foreground">
            {failedId === audio.id ? (
              'No se puede escuchar ahora'
            ) : pending ? (
              <UploadState shown={shown} />
            ) : (
              <>
                <WifiOff aria-hidden className="size-3" strokeWidth={2.4} />
                Necesita conexión
              </>
            )}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        aria-label={`Velocidad ${rateText}. Cambiar`}
        onClick={cycleRate}
        className={cn(
          'relative h-8 min-w-11 shrink-0 rounded-full border border-border bg-card px-2 text-[13px] font-bold before:absolute before:-inset-1.5 before:content-[""] hover:bg-fill',
          focusRing,
        )}
      >
        {rateText}
      </button>
      <AudioMenu
        name={name}
        textStays={item.notes !== null}
        isDesktop={isDesktop}
        onSave={
          blocked
            ? undefined
            : () => void download(shown, url, audioFileName(item.title, audio.mime))
        }
        onRemove={onRemove}
      />
    </li>
  )
}

/** «Guardar en el móvil» (F6): lo recién grabado sale del aparato; lo demás se baja antes. */
async function download({ audio }: ShownAudio, url: string | null, name: string) {
  try {
    const local = knownAudioBlob(audio.id)
    if (!local && url === null) return
    const blob = local ?? (await (await fetch(url ?? '')).blob())
    await saveBlob(name, blob)
  } catch {
    showUndoToast({ message: 'No se ha podido guardar el audio' })
  }
}

function AudioMenu({
  name,
  textStays,
  isDesktop,
  onSave,
  onRemove,
}: {
  name: string
  textStays: boolean
  isDesktop: boolean
  onSave: (() => void) | undefined
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const itemClass =
    'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3.5 text-[15px] font-medium outline-none select-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-fill md:min-h-11 md:text-sm'
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`${name}: opciones`}
          className={cn(
            'grid h-11 w-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground hover:bg-fill hover:text-foreground',
            focusRing,
          )}
        >
          <Ellipsis aria-hidden className="size-5" strokeWidth={2.4} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-60 w-[250px] rounded-2xl border border-border-soft bg-popover p-1.5 text-popover-foreground shadow-popover outline-none"
        >
          <DropdownMenu.Item
            disabled={onSave === undefined}
            onSelect={() => onSave?.()}
            className={itemClass}
          >
            <Download aria-hidden className="size-[18px] text-muted-foreground" strokeWidth={2} />
            {isDesktop ? 'Descargar' : 'Guardar en el móvil'}
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="mx-3 my-1 h-px bg-border-soft" />
          <DropdownMenu.Item onSelect={onRemove} className={cn(itemClass, 'text-destructive')}>
            <Trash2 aria-hidden className="size-[18px]" strokeWidth={2} />
            <span>
              Quitar el audio
              {textStays && (
                <span className="block text-xs font-normal text-muted-foreground">
                  El texto se queda
                </span>
              )}
            </span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
