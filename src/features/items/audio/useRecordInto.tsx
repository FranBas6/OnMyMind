import { useQueryClient } from '@tanstack/react-query'
import { Mic, Trash2 } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'

import { KeyboardSheetContent } from '@/components/sheets/KeyboardSheet'
import { useCurrentUser } from '@/features/profile'
import {
  CONFIRM_DISCARD_MS,
  formatDuration,
  RecordPanel,
  useRecorder,
  whenVisible,
  type Recording,
} from '@/features/voice'
import { POSITION_STEP } from '@/lib/reorder'
import { showUndoToast } from '@/lib/undoToast'

import { useAudioMutation } from '../hooks/useItemMutations'
import type { Item } from '../types'
import { outboxSnapshot, takeFromOutbox } from './outbox'
import { stopAudio } from './player'
import { saveRecording } from './useSaveRecording'

/**
 * Grabar un audio para una cosa que ya existe (diseño 32, F8): la hoja de la captura, sin listas,
 * que dice a qué se añade. Cerrarla es guardar, como allí.
 */
export function useRecordInto(item: Item, isDesktop: boolean) {
  const queryClient = useQueryClient()
  const mutation = useAudioMutation()
  const [open, setOpen] = useState(false)

  const keep = async (recording: Recording) => {
    const positions = [
      ...(item.audios ?? []),
      ...outboxSnapshot().flatMap((entry) => (entry.itemId === item.id ? [entry.audio] : [])),
    ].map((audio) => audio.position)
    const id = await saveRecording(
      queryClient,
      item.id,
      recording,
      Math.max(0, ...positions) + POSITION_STEP,
    )
    return () => {
      void takeFromOutbox(id).then((entry) => {
        // Si ya había subido, se quita de arriba.
        if (!entry) mutation.mutate({ type: 'remove', item, audioId: id })
      })
    }
  }

  const me = useCurrentUser()
  const recorder = useRecorder({
    owner: me.id,
    onDone: async (recording, reason) => {
      setOpen(false)
      if (reason === 'discard') {
        if (recording.durationMs > CONFIRM_DISCARD_MS) return
        showUndoToast({
          icon: Trash2,
          message: 'Grabación descartada',
          onUndo: () => void keep(recording),
        })
        return
      }
      const saved = keep(recording)
      const cut = reason === 'cut'
      const message = cut
        ? `La grabación se cortó en ${formatDuration(recording.durationMs)}. Lo grabado está aquí.`
        : reason === 'limit'
          ? 'Llegaste a 5 minutos. Audio guardado.'
          : 'Audio añadido'
      whenVisible(() => {
        showUndoToast({
          icon: Mic,
          message,
          long: cut,
          onUndo: () =>
            void saved.then((undo) => {
              undo()
            }),
        })
      })
      await saved
    },
  })

  const close = () => {
    const { status } = recorder
    if (status === 'recording' || status === 'paused') recorder.stop('save')
    else if (status !== 'stopping') {
      recorder.cancel()
      setOpen(false)
    }
  }

  const panel = (
    <RecordPanel
      recorder={recorder}
      dialog={isDesktop}
      onWrite={close}
      writeLabels={['Ahora no', 'Cerrar']}
    >
      <p className="truncate text-center text-sm text-muted-foreground">
        Se añade a <b className="font-bold text-foreground">{item.title}</b>
      </p>
    </RecordPanel>
  )

  const sheet = (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
        {isDesktop ? (
          <Dialog.Content
            aria-describedby={undefined}
            // El foco va a «Guardar», que se enfoca solo: ↩ guarda.
            onOpenAutoFocus={(event) => {
              event.preventDefault()
            }}
            className="fixed top-[120px] left-1/2 z-50 w-[600px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-3xl border border-border bg-card px-6 pt-[22px] pb-5 text-foreground shadow-dialog outline-none"
          >
            <Dialog.Title className="sr-only">Grabar un audio</Dialog.Title>
            {panel}
          </Dialog.Content>
        ) : (
          <KeyboardSheetContent title="Grabar un audio">{panel}</KeyboardSheetContent>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  )

  return {
    start: () => {
      stopAudio()
      setOpen(true)
      void recorder.start()
    },
    sheet,
  }
}
