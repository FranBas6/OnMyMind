import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'

import type { Recording } from '@/features/voice'
import { POSITION_STEP } from '@/lib/reorder'

import { addToOutbox, dropFromOutbox, startOutbox } from './outbox'

/**
 * Guardar lo grabado en una cosa, y deshacerlo. Con el hook montado (la captura, en toda la zona
 * privada), la bandeja de salida sube lo que falte.
 */
export function useSaveRecording() {
  const queryClient = useQueryClient()
  useEffect(() => startOutbox(queryClient), [queryClient])
  return useMemo(
    () => ({
      save: async (itemId: string, recording: Recording) => {
        const data = await recording.blob.arrayBuffer()
        await addToOutbox(
          queryClient,
          itemId,
          {
            id: crypto.randomUUID(),
            path: '',
            // Sin el `;codecs=…`: es lo que admiten la base y el bucket.
            mime: recording.mime.split(';')[0] ?? recording.mime,
            sizeBytes: data.byteLength,
            durationMs: Math.max(1, Math.round(recording.durationMs)),
            peaks: recording.peaks,
            recordedAt: recording.recordedAt,
            position: POSITION_STEP,
            createdBy: '',
          },
          data,
        )
      },
      undo: dropFromOutbox,
    }),
    [queryClient],
  )
}
