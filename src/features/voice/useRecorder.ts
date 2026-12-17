import { useCallback, useEffect, useRef, useState } from 'react'

import {
  MAX_RECORDING_MS,
  microphoneError,
  supportedFormats,
  VOICE_BITS_PER_SECOND,
} from './recorder'

export interface Recording {
  blob: Blob
  mime: string
  durationMs: number
}

type Status = 'idle' | 'asking' | 'recording' | 'stopping'

interface Options {
  onDone: (recording: Recording) => void
  /** Lo que va pasando, para la pantalla de prueba. */
  onEvent?: (text: string) => void
}

/**
 * Una grabación: pide el micrófono al empezar (nunca antes), guarda por trozos cada segundo, para a
 * los cinco minutos y suelta el micrófono al acabar. Mientras graba, pide que la pantalla no se
 * apague: al bloquearse, el iPhone corta el micrófono.
 */
export function useRecorder({ onDone, onEvent }: Options) {
  const [status, setStatus] = useState<Status>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const alive = useRef(true)
  const callbacks = useRef({ onDone, onEvent })
  useEffect(() => {
    callbacks.current = { onDone, onEvent }
  })

  const start = useCallback(async () => {
    const note = (text: string) => callbacks.current.onEvent?.(text)
    setError(null)
    setElapsedMs(0)
    setStatus('asking')
    let stream: MediaStream | null = null
    let lock: WakeLockSentinel | null = null
    try {
      const asked = performance.now()
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      note(`Micrófono abierto en ${String(Math.round(performance.now() - asked))} ms`)
      const source = stream
      const release = () => {
        for (const track of source.getTracks()) track.stop()
      }
      // Se fue de la pantalla mientras el navegador preguntaba: no se deja el micrófono abierto.
      if (!alive.current) {
        release()
        return
      }

      const format = supportedFormats()[0]
      const recorder = new MediaRecorder(source, {
        ...(format !== undefined && { mimeType: format }),
        audioBitsPerSecond: VOICE_BITS_PER_SECOND,
      })
      const chunks: Blob[] = []
      const began = performance.now()
      const tick = window.setInterval(() => {
        const elapsed = performance.now() - began
        setElapsedMs(elapsed)
        if (elapsed >= MAX_RECORDING_MS) stop()
      }, 250)
      const onVisibility = () => {
        note(document.visibilityState === 'hidden' ? 'La app se ha escondido' : 'La app ha vuelto')
      }
      document.addEventListener('visibilitychange', onVisibility)

      const stop = () => {
        if (recorder.state === 'inactive') return
        setStatus('stopping')
        recorder.stop()
      }
      stopRef.current = stop

      for (const track of source.getAudioTracks()) {
        track.onmute = () => note('El sistema ha silenciado el micrófono')
        track.onunmute = () => note('El micrófono ha vuelto')
        // Otra app o el sistema se lo queda: se guarda lo grabado hasta ahí.
        track.onended = () => {
          note('El sistema ha cerrado el micrófono')
          stop()
        }
      }
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onerror = () => {
        note('El navegador ha fallado al grabar')
        stop()
      }
      recorder.onstop = () => {
        window.clearInterval(tick)
        document.removeEventListener('visibilitychange', onVisibility)
        release()
        void lock?.release().catch(() => undefined)
        stopRef.current = null
        if (!alive.current) return
        setStatus('idle')
        // Algunos navegadores lo dejan vacío en uno de los dos sitios.
        const mime =
          [recorder.mimeType, chunks[0]?.type, format].find((type) => type) ?? 'audio/webm'
        const blob = new Blob(chunks, { type: mime })
        if (blob.size === 0) {
          setError('La grabación ha salido vacía. Prueba otra vez.')
          note('Grabación vacía')
          return
        }
        callbacks.current.onDone({ blob, mime, durationMs: performance.now() - began })
      }
      recorder.start(1000)
      setStatus('recording')
      note(`Grabando en ${recorder.mimeType || 'formato sin decir'}`)
      // Algunos navegadores no lo tienen, o no dejan con poca batería: se graba igual.
      try {
        lock = await navigator.wakeLock.request('screen')
        note('La pantalla se queda encendida')
      } catch {
        note('La pantalla puede apagarse sola')
      }
    } catch (cause) {
      for (const track of stream?.getTracks() ?? []) track.stop()
      if (!alive.current) return
      setStatus('idle')
      setError(microphoneError(cause))
      note(`Error: ${cause instanceof Error ? `${cause.name}: ${cause.message}` : 'desconocido'}`)
    }
  }, [])

  const stop = useCallback(() => {
    stopRef.current?.()
  }, [])

  // Al salir de la pantalla, el micrófono se suelta.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stopRef.current?.()
    }
  }, [])

  return { status, elapsedMs, error, start, stop }
}
