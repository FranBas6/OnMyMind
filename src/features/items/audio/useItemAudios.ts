import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

import { useOnline } from '@/hooks/useOnline'
import { queryKeys } from '@/lib/query/queryKeys'

import type { Item, ItemAudio } from '../types'
import { AUDIO_URL_STALE_MS, signedAudioUrl } from './audios'
import {
  knownAudioUrl,
  localAudioUrl,
  outboxSnapshot,
  subscribeOutbox,
  type PendingAudio,
} from './outbox'

export interface ShownAudio {
  audio: ItemAudio
  /** Si aún está en la bandeja de salida: cómo va, y se escucha desde el aparato. */
  pending: PendingAudio | null
}

/** Los audios de una cosa: los subidos y, al final, los que aún están en este aparato. */
export function useItemAudios(item: Pick<Item, 'id' | 'audios'>): ShownAudio[] {
  const outbox = useSyncExternalStore(subscribeOutbox, outboxSnapshot)
  const uploaded = item.audios ?? []
  return [
    ...uploaded.map((audio) => ({ audio, pending: null })),
    ...outbox
      .filter(
        (entry) =>
          entry.itemId === item.id && !uploaded.some((audio) => audio.id === entry.audio.id),
      )
      .map((entry) => ({ audio: entry.audio, pending: entry })),
  ]
}

/** De dónde se escucha: del aparato si aún no se ha subido; si no, con un enlace firmado. */
export function useAudioUrl({ audio, pending }: ShownAudio): {
  url: string | null
  /** Está arriba, aquí no, y no hay red. */
  needsNetwork: boolean
} {
  const online = useOnline()
  const local = pending ? localAudioUrl(pending) : knownAudioUrl(audio.id)
  const signed = useQuery({
    queryKey: queryKeys.audioUrl(audio.path),
    queryFn: () => signedAudioUrl(audio.path),
    enabled: local === undefined && audio.path !== '',
    staleTime: AUDIO_URL_STALE_MS,
  })
  if (local !== undefined) return { url: local, needsNetwork: false }
  return { url: signed.data ?? null, needsNetwork: !online }
}
