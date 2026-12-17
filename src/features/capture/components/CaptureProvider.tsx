import { useNavigate, useRouterState } from '@tanstack/react-router'
import { Check, Mic, Trash2 } from 'lucide-react'
import { Dialog } from 'radix-ui'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { KeyboardSheetContent } from '@/components/sheets/KeyboardSheet'
import {
  destinationShortName,
  destinationsOf,
  firstFinalStatus,
  newItemKindAndStatus,
  pastedLinesSaved,
  useCreateWithDate,
  useDeleteItem,
  useFillCapturedLink,
  useSaveRecording,
  useSublists,
  voiceNoteTitle,
  type ChoosableKind,
  type Destination,
  type LineToSave,
  type NewItemLink,
  type WrittenDate,
} from '@/features/items'
import { useCurrentUser } from '@/features/profile'
import { useLists, type List } from '@/features/lists'
import { useProfile } from '@/features/profile'
import { CONFIRM_DISCARD_MS, formatDuration, recoverDrafts, whenVisible } from '@/features/voice'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useReturnFocus } from '@/hooks/useReturnFocus'
import { showUndoToast } from '@/lib/undoToast'

import { CaptureContext, type CaptureApi, type OpenCaptureOptions } from '../captureContext'
import { useCaptureShortcut } from '../hooks/useCaptureShortcut'
import { CaptureForm, type RecordedNote } from './CaptureForm'

interface CaptureState {
  open: boolean
  text: string
  /** Abierta ya grabando (plan 09). */
  record: boolean
  /**
   * La lista o sublista abierta al capturar: el id sale de la URL (`/lists/$listId`, o
   * `/lists/$listId/$sublistId` dentro de una sublista, que sale elegida: diseño 12, A4).
   */
  originId: string | undefined
  /** Cada apertura empieza de cero: texto, lista elegida, «···» cerrado. */
  session: number
}

const LIST_PATH = /^\/lists\/([^/]+)(?:\/([^/]+))?/

/**
 * Captura rápida para toda la zona privada (02 §Captura rápida, pantalla 3 y diseño 07). La abren
 * el botón + de móvil, el botón del sidebar, el atajo ⌘⇧Espacio y la ruta `/add` (también el
 * Atajo de iOS, con `?url=`). Guardar cierra
 * al instante, crea el ítem de forma optimista (también sin red) y enseña «Guardado en Casa» con
 * «Deshacer», que lo borra.
 */
export function CaptureProvider({ children }: { children: ReactNode }) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const lists = useLists()
  const sublists = useSublists()
  const profile = useProfile()
  const createItem = useCreateWithDate()
  const deleteItem = useDeleteItem()
  const fillLink = useFillCapturedLink()
  const recordings = useSaveRecording()
  const navigate = useNavigate()
  const me = useCurrentUser()
  const closing = useRef<(() => boolean) | null>(null)
  const setClosing = useCallback((beforeClose: (() => boolean) | null) => {
    closing.current = beforeClose
  }, [])
  const [state, setState] = useState<CaptureState>({
    open: false,
    text: '',
    record: false,
    originId: undefined,
    session: 0,
  })

  // Al cerrarla, el foco vuelve a quien la abrió («¿Qué tienes en mente?», el +), no a `BODY`: el
  // campo se enfoca solo antes de que Radix apunte de dónde venía (QA H26).
  const returnFocus = useReturnFocus(state.open)

  const open = useCallback(
    (options?: OpenCaptureOptions) => {
      returnFocus.remember()
      const match = LIST_PATH.exec(pathname)
      const originId = match?.[2] ?? match?.[1]
      setState((current) => ({
        open: true,
        text: options?.text ?? '',
        record: options?.record ?? false,
        originId,
        session: current.session + 1,
      }))
    },
    [pathname, returnFocus],
  )
  const close = useCallback(() => {
    setState((current) => ({ ...current, open: false }))
  }, [])

  const openFromShortcut = useCallback(() => {
    open()
  }, [open])
  useCaptureShortcut(openFromShortcut)

  const all: List[] = lists.data
    ? [...(lists.data.inbox ? [lists.data.inbox] : []), ...lists.data.lists]
    : []
  const destinations = destinationsOf(all, sublists)
  const origin = destinations.find((destination) => destination.id === state.originId)

  // Lo capturado nace con el tipo de la pastilla (5.4): el que propone la lista, si no se cambió.
  // Con un enlace cuya página aún no había llegado, se completa cuando llegue.
  const save = (
    title: string,
    destination: Destination,
    link: NewItemLink | undefined,
    written: WrittenDate | null,
    kind: ChoosableKind,
    notes: string | null,
  ) => {
    const { list, sublist } = destination
    const item = createItem(
      {
        id: crypto.randomUUID(),
        listId: list.id,
        parentId: sublist?.id ?? null,
        title,
        ...(notes && { notes }),
        ...newItemKindAndStatus(kind),
        ...(link && { link }),
      },
      written,
    )
    fillLink(item)
    close()
    showUndoToast({
      icon: Check,
      message: `Guardado en ${destinationShortName(destination)}`,
      onUndo: () => {
        deleteItem.mutate(item)
      },
    })
  }

  // Pegar varias líneas (4.3, diseño 23, B3): una cosa por línea, en orden (la cola de ítems las
  // envía de una en una, también sin red), y un solo aviso, «6 cosas en Compras», cuyo «Deshacer»
  // las borra todas.
  const saveMany = (lines: LineToSave[], destination: Destination, kind: ChoosableKind) => {
    const { list, sublist } = destination
    const base = newItemKindAndStatus(kind)
    const items = lines.map((line) =>
      createItem(
        {
          id: crypto.randomUUID(),
          listId: list.id,
          parentId: sublist?.id ?? null,
          title: line.title,
          kind: base.kind,
          status: line.done ? firstFinalStatus(base.kind) : base.status,
        },
        line.written,
      ),
    )
    close()
    showUndoToast({
      icon: Check,
      message: pastedLinesSaved(items.length, destinationShortName(destination)),
      onUndo: () => {
        for (const item of items) deleteItem.mutate(item)
      },
    })
  }

  // Lo grabado (plan 09, diseño 32, G6–G9): una nota con su audio. Cortado o acabado el tiempo, se
  // guarda igual y lo dice; descartado algo corto, se puede deshacer.
  const saveRecording = async (
    { recording, reason, destination, note }: RecordedNote,
    { recovered = false }: { recovered?: boolean } = {},
  ) => {
    const { list, sublist } = destination
    const place = destinationShortName(destination)
    const keep = () => {
      const item = createItem(
        {
          id: crypto.randomUUID(),
          listId: list.id,
          parentId: sublist?.id ?? null,
          title: note?.title ?? voiceNoteTitle(recording.recordedAt),
          ...(note?.notes && { notes: note.notes }),
          ...newItemKindAndStatus('note'),
        },
        null,
      )
      return { item, saved: recordings.save(item.id, recording) }
    }
    if (reason === 'discard') {
      // Con algo escrito, se vuelve a ello.
      if (!note) close()
      // Lo largo ya se preguntó.
      if (recording.durationMs <= CONFIRM_DISCARD_MS) {
        showUndoToast({
          icon: Trash2,
          message: 'Grabación descartada',
          onUndo: () => {
            void keep().saved
            close()
          },
        })
      }
      return
    }
    const { item, saved } = keep()
    close()
    const undo = () => {
      void recordings.undo(item.id)
      deleteItem.mutate(item)
    }
    if (reason !== 'cut') {
      showUndoToast({
        icon: Mic,
        message:
          reason === 'limit'
            ? `Llegaste a 5 minutos. Guardada en ${place}.`
            : `Nota de voz en ${place}`,
        long: reason === 'limit',
        onUndo: undo,
      })
      await saved
      return
    }
    // Al bloquear el móvil no hay nadie mirando: el aviso espera a que se vuelva.
    whenVisible(() => {
      showUndoToast({
        icon: Mic,
        message: recovered
          ? `Recuperamos una grabación de ${formatDuration(recording.durationMs)}. Está en ${place}.`
          : `La grabación se cortó en ${formatDuration(recording.durationMs)}. Está en ${place}.`,
        long: true,
        actionLabel: 'Ver',
        onUndo: () => {
          void navigate(
            sublist
              ? {
                  to: '/lists/$listId/$sublistId',
                  params: { listId: list.id, sublistId: sublist.id },
                  search: { item: item.id },
                }
              : { to: '/lists/$listId', params: { listId: list.id }, search: { item: item.id } },
          )
        },
      })
    })
    await saved
  }

  // La app se cerró de golpe grabando: lo que se guardó a trozos pasa a «En mente» al volver.
  const inboxReady = destinations.some(({ list }) => list.kind === 'inbox')
  const recover = useEffectEvent(async () => {
    const inbox = destinations.find(({ list, sublist }) => list.kind === 'inbox' && !sublist)
    if (!inbox) return
    for (const draft of await recoverDrafts(me.id)) {
      await saveRecording(
        { recording: draft.recording, reason: 'cut', destination: inbox, note: null },
        { recovered: true },
      )
      await draft.forget()
    }
  })
  const looked = useRef(false)
  useEffect(() => {
    if (!inboxReady || looked.current) return
    looked.current = true
    void recover()
  }, [inboxReady])

  const api = useMemo<CaptureApi>(() => ({ open, isOpen: state.open }), [open, state.open])

  const form = (
    <CaptureForm
      key={state.session}
      variant={isDesktop ? 'dialog' : 'sheet'}
      destinations={destinations}
      initialText={state.text}
      origin={origin}
      defaultListId={profile.data?.settings.defaultListId ?? null}
      onSave={save}
      onSaveMany={saveMany}
      onClose={close}
      record={state.record}
      onRecorded={saveRecording}
      owner={me.id}
      onClosing={setClosing}
    />
  )

  return (
    <CaptureContext value={api}>
      {children}
      <Dialog.Root
        open={state.open}
        onOpenChange={(next) => {
          // Grabando, cerrar es guardar: cierra al terminar (`saveRecording`).
          if (!next && !closing.current?.()) close()
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />
          {isDesktop ? (
            <Dialog.Content
              aria-describedby={undefined}
              // El campo ya se enfoca solo (`autoFocus`); sin esto, Radix pondría el foco en «Cerrar».
              onOpenAutoFocus={(event) => {
                event.preventDefault()
              }}
              onCloseAutoFocus={returnFocus.onCloseAutoFocus}
              className="fixed top-[120px] left-1/2 z-50 w-[720px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-3xl border border-border bg-card px-6 pt-[22px] pb-5 text-foreground shadow-dialog outline-none"
            >
              <Dialog.Title className="sr-only">Captura rápida</Dialog.Title>
              {form}
            </Dialog.Content>
          ) : (
            <KeyboardSheetContent
              title="Captura rápida"
              onCloseAutoFocus={returnFocus.onCloseAutoFocus}
            >
              {form}
            </KeyboardSheetContent>
          )}
        </Dialog.Portal>
      </Dialog.Root>
    </CaptureContext>
  )
}
