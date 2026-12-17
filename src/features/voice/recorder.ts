/**
 * Grabar con el micrófono (plan 09). Solo lo que hace falta saber del navegador: qué formato usar y
 * qué ha pasado cuando no deja. La grabación en sí está en `useRecorder.ts`.
 */

/** Cinco minutos (Fran, 2026-12-17). */
export const MAX_RECORDING_MS = 5 * 60 * 1000

/** Voz: suficiente para entenderla y transcribirla, y ocupa ~0,25 MB por minuto. Es orientativo. */
export const VOICE_BITS_PER_SECOND = 32_000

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

export function supportedFormats(
  isSupported: (type: string) => boolean = (type) => MediaRecorder.isTypeSupported(type),
): string[] {
  return FORMATS.filter((type) => isSupported(type))
}

/** La extensión para compartirlo o abrirlo en otro aparato. */
export function audioExtension(mime: string): string {
  if (mime.startsWith('audio/mp4')) return 'm4a'
  if (mime.startsWith('audio/ogg')) return 'ogg'
  return 'webm'
}

/** Si este navegador puede grabar. Sin HTTPS no hay `mediaDevices`. */
export function canRecord(): boolean {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof (navigator.mediaDevices as MediaDevices | undefined)?.getUserMedia === 'function'
  )
}

/** Por qué no se ha podido abrir el micrófono, en palabras. */
export function microphoneError(error: unknown): string {
  const name = error instanceof Error || error instanceof DOMException ? error.name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador o del móvil.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No se encuentra ningún micrófono.'
    case 'NotReadableError':
    case 'AbortError':
      return 'El micrófono está ocupado. Puede que lo use otra app o una llamada.'
    default:
      return 'No se ha podido usar el micrófono.'
  }
}

/** «0:07», «4:59». */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`
}
