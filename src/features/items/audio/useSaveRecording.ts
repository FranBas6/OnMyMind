import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'

import type { Recording } from '@/features/voice'
import { POSITION_STEP } from '@/lib/reorder'

import { addToOutbox, dropFromOutbox, startOutbox } from './outbox'

/** Guarda lo grabado en una cosa, en la bandeja de salida. Devuelve el id del audio. */
export async function saveRecording(
  queryClient: QueryClient,
  itemId: string,
  recording: Recording,
  position = POSITION_STEP,
): Promise<string> {
  const id = crypto.randomUUID()
  const data = await recording.blob.arrayBuffer()
  await addToOutbox(
    queryClient,
    itemId,
    {
      id,
      path: '',
      // Sin el `;codecs=…`: es lo que admiten la base y el bucket.
      mime: recording.mime.split(';')[0] ?? recording.mime,
      sizeBytes: data.byteLength,
      durationMs: Math.max(1, Math.round(recording.durationMs)),
      peaks: recording.peaks,
      recordedAt: recording.recordedAt,
      position,
      createdBy: '',
    },
    data,
  )
  return id
}

/**
 * Guardar lo grabado en la captura, y deshacerlo. Con el hook montado (la captura, en toda la zona
 * privada), la bandeja de salida sube lo que falte.
 */
export function useSaveRecording() {
  const queryClient = useQueryClient()
  useEffect(() => startOutbox(queryClient), [queryClient])
  return useMemo(
    () => ({
      save: (itemId: string, recording: Recording) => saveRecording(queryClient, itemId, recording),
      undo: dropFromOutbox,
    }),
    [queryClient],
  )
}
