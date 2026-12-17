/**
 * Grabar con el micrófono (plan 09). Solo lo que hace falta saber del navegador: qué formato usar y
 * qué ha pasado cuando no deja. La grabación en sí está en `useRecorder.ts`.
 */

/** Cinco minutos (Fran, 2026-12-17), y cuándo se avisa de que se acaban. */
export const MAX_RECORDING_MS = 5 * 60 * 1000
export const WARNING_MS = MAX_RECORDING_MS - 30 * 1000

/** Descartar algo más largo se pregunta; más corto, se deshace (diseño 32). */
export const CONFIRM_DISCARD_MS = 10_000

/** Voz: suficiente para entenderla y transcribirla, y ocupa ~0,25 MB por minuto. Es orientativo. */
export const VOICE_BITS_PER_SECOND = 32_000

/** Cuántas ondas se guardan con el audio (la base admite 64). */
export const SAVED_PEAKS = 48

export interface Recording {
  blob: Blob
  mime: string
  durationMs: number
  peaks: number[]
  /** Cuándo empezó. */
  recordedAt: Date
}

/**
 * De más a menos compatible: el MP4 con AAC suena en todos los aparatos; el WebM, quizá no en los
 * Apple antiguos. Cada navegador graba en lo que sabe.
 */
const FORMATS = [
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const

export function recordingFormat(
  isSupported: (type: string) => boolean = (type) => MediaRecorder.isTypeSupported(type),
): string | undefined {
  return FORMATS.find((type) => isSupported(type))
}

/** Si este navegador puede grabar. Sin HTTPS no hay `mediaDevices`. */
export function canRecord(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof (navigator.mediaDevices as MediaDevices | undefined)?.getUserMedia === 'function'
  )
}

/** Por qué no se ha podido grabar. */
export type RecorderProblem = 'denied' | 'busy' | 'missing' | 'failed'

export function recorderProblem(error: unknown): RecorderProblem {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'missing'
    case 'NotReadableError':
    case 'AbortError':
      return 'busy'
    default:
      return 'failed'
  }
}

/**
 * Cómo volver a dar el permiso. La app instalada no tiene barra de direcciones, así que el camino
 * es otro, y distinto en cada aparato (revisión del diseño 32).
 */
export function permissionHelp(device: string, installed: boolean): string {
  if (device === 'iPhone' || device === 'iPad') {
    return installed
      ? `Cierra OnMyMind del todo y vuelve a abrirla: te lo preguntará otra vez. Si no, mira en Ajustes del ${device} › Apps › Safari › Micrófono.`
      : 'Para volver a darlo, toca el icono junto a la dirección › Ajustes del sitio web › Micrófono › Permitir.'
  }
  if (device === 'móvil' && installed) {
    return 'Para volver a darlo, mantén pulsado el icono de OnMyMind › Información › Permisos › Micrófono.'
  }
  return 'Para volver a darlo, toca el icono junto a la dirección y activa Micrófono.'
}

/** «0:07», «4:59». */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`
}

/** Lo fuerte que suena un instante, de 0 a 100. 128 es el silencio. */
export function levelOf(samples: Uint8Array): number {
  let sum = 0
  for (const sample of samples) sum += ((sample - 128) / 128) ** 2
  const loudness = Math.sqrt(sum / Math.max(1, samples.length))
  // Hablando normal ronda 0,05–0,2: con la raíz, la voz baja también se ve.
  return Math.min(100, Math.round(Math.sqrt(loudness) * 160))
}

/** Todas las medidas resumidas en unas pocas ondas: la más alta de cada trozo. */
export function summarizePeaks(levels: readonly number[], count = SAVED_PEAKS): number[] {
  if (levels.length <= count) return [...levels]
  return Array.from({ length: count }, (_, index) =>
    Math.max(
      ...levels.slice(
        Math.floor((index * levels.length) / count),
        Math.floor(((index + 1) * levels.length) / count),
      ),
    ),
  )
}
