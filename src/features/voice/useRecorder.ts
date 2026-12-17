import { useCallback, useEffect, useRef, useState } from 'react'

import { thisDevice } from '@/lib/device/device'

import { startDraft } from './draft'
import {
  levelOf,
  MAX_RECORDING_MS,
  recorderProblem,
  recordingFormat,
  summarizePeaks,
  VOICE_BITS_PER_SECOND,
  type RecorderProblem,
  type Recording,
} from './recorder'

/** Por qué terminó: «Guardar» (o cerrar la hoja), «Descartar», los 5 minutos o algo la cortó. */
export type StopReason = 'save' | 'discard' | 'limit' | 'cut'

export type RecorderStatus = 'idle' | 'asking' | 'recording' | 'paused' | 'stopping'

/** Cada cuánto se mide la voz, y cuántas ondas se ven a la vez. */
const SAMPLE_MS = 100
const SHOWN_LEVELS = 40
/** Un silencio del sistema más corto no es un corte (algunos navegadores empiezan así). */
const MUTE_GRACE_MS = 1500

interface Active {
  stop: (reason: StopReason) => void
  pause: () => void
  resume: () => void
}

/**
 * Una grabación (plan 09): pide el micrófono al empezar, nunca antes; guarda por trozos, para a los
 * cinco minutos y suelta el micrófono al acabar. Pide que la pantalla no se apague.
 *
 * **Los cortes:** al bloquear el iPhone o salir de la app, el sistema calla el micrófono sin avisar
 * y el tiempo seguía corriendo (probado por Fran, 2026-12-17). En el móvil y la tableta se para ahí
 * mismo, y lo grabado se guarda con su duración de verdad. En el ordenador, cambiar de pestaña no
 * corta nada.
 */
export function useRecorder({
  owner,
  onDone,
}: {
  /** De quién es, para recuperarla si la app se cierra a mitad (`draft.ts`). */
  owner: string
  /** Si devuelve una promesa, lo guardado a trozos no se borra hasta que termine. */
  onDone: (recording: Recording, reason: StopReason) => void | Promise<void>
}) {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [levels, setLevels] = useState<number[]>([])
  const [problem, setProblem] = useState<RecorderProblem | null>(null)
  const active = useRef<Active | null>(null)
  /** Cada intento: si se cancela mientras el navegador pregunta, el micrófono no se queda abierto. */
  const attempt = useRef(0)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  const start = useCallback(async () => {
    const mine = ++attempt.current
    setProblem(null)
    setElapsedMs(0)
    setLevels([])
    setStatus('asking')

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      if (mine !== attempt.current) return
      setStatus('idle')
      setProblem(recorderProblem(error))
      return
    }
    const release = () => {
      for (const track of stream.getTracks()) track.stop()
    }
    if (mine !== attempt.current) {
      release()
      return
    }

    let recorder: MediaRecorder
    const format = recordingFormat()
    try {
      recorder = new MediaRecorder(stream, {
        ...(format !== undefined && { mimeType: format }),
        audioBitsPerSecond: VOICE_BITS_PER_SECOND,
      })
    } catch (error) {
      release()
      setStatus('idle')
      setProblem(recorderProblem(error))
      return
    }

    const recordedAt = new Date()
    const chunks: Blob[] = []
    const measured: number[] = []
    const draft = startDraft(owner)
    const meter = openMeter(stream)
    let reason: StopReason = 'cut'
    let lock: WakeLockSentinel | null = null
    // Lo grabado hasta la última pausa, y desde cuándo corre (o `null`, parado).
    let counted = 0
    let since: number | null = performance.now()
    const elapsed = () => counted + (since === null ? 0 : performance.now() - since)
    const freeze = () => {
      counted = elapsed()
      since = null
    }

    const stop = (why: StopReason) => {
      if (recorder.state === 'inactive') return
      reason = why
      freeze()
      setStatus('stopping')
      recorder.stop()
    }

    const tick = window.setInterval(() => {
      if (since === null) return
      const level = meter?.read() ?? null
      if (level !== null) {
        measured.push(level)
        setLevels(measured.slice(-SHOWN_LEVELS))
      }
      setElapsedMs(elapsed())
      if (elapsed() >= MAX_RECORDING_MS) stop('limit')
    }, SAMPLE_MS)

    const onHidden = () => {
      if (document.visibilityState === 'hidden' && thisDevice() !== 'ordenador') stop('cut')
    }
    document.addEventListener('visibilitychange', onHidden)

    let muted: number | undefined
    for (const track of stream.getAudioTracks()) {
      track.onmute = () => {
        muted = window.setTimeout(() => {
          counted = Math.max(0, elapsed() - MUTE_GRACE_MS)
          since = null
          stop('cut')
        }, MUTE_GRACE_MS)
      }
      track.onunmute = () => {
        window.clearTimeout(muted)
      }
      track.onended = () => {
        stop('cut')
      }
    }

    recorder.ondataavailable = (event) => {
      if (event.data.size === 0) return
      chunks.push(event.data)
      draft.add(event.data, {
        mime: recorder.mimeType || event.data.type,
        recordedAt,
        durationMs: elapsed(),
        peaks: summarizePeaks(measured),
      })
    }
    recorder.onerror = () => {
      stop('cut')
    }
    recorder.onstop = () => {
      // Si paró el navegador por su cuenta, el tiempo aún corría.
      freeze()
      window.clearInterval(tick)
      window.clearTimeout(muted)
      document.removeEventListener('visibilitychange', onHidden)
      release()
      meter?.close()
      void lock?.release().catch(() => undefined)
      active.current = null
      setStatus('idle')
      // Algunos navegadores dejan vacío el tipo en uno de los dos sitios.
      const mime = [recorder.mimeType, chunks[0]?.type, format].find((type) => type) ?? 'audio/webm'
      const blob = new Blob(chunks, { type: mime })
      if (blob.size === 0) {
        if (reason !== 'discard') setProblem('failed')
        void draft.end()
        return
      }
      const saved = done.current(
        { blob, mime, durationMs: counted, peaks: summarizePeaks(measured), recordedAt },
        reason,
      )
      void Promise.resolve(saved).finally(() => void draft.end())
    }

    active.current = {
      stop,
      pause: () => {
        if (recorder.state !== 'recording') return
        recorder.pause()
        freeze()
        setStatus('paused')
      },
      resume: () => {
        if (recorder.state !== 'paused') return
        recorder.resume()
        since = performance.now()
        setStatus('recording')
      },
    }
    recorder.start(1000)
    setStatus('recording')
    // Algunos navegadores no lo tienen, o no dejan con poca batería: se graba igual.
    try {
      lock = await navigator.wakeLock.request('screen')
      // Ya terminó mientras se pedía.
      if (!stream.active) await lock.release()
    } catch {
      lock = null
    }
  }, [owner])

  const stop = useCallback((reason: StopReason) => {
    active.current?.stop(reason)
  }, [])
  const pause = useCallback(() => {
    active.current?.pause()
  }, [])
  const resume = useCallback(() => {
    active.current?.resume()
  }, [])
  /** «Mejor escribo», o cerrar mientras el navegador pregunta. */
  const cancel = useCallback(() => {
    attempt.current++
    setStatus('idle')
    setProblem(null)
  }, [])

  // Al desaparecer la pantalla, lo grabado se guarda: solo «Descartar» borra.
  useEffect(
    () => () => {
      active.current?.stop('cut')
    },
    [],
  )

  return { status, elapsedMs, levels, problem, start, stop, pause, resume, cancel }
}

export type Recorder = ReturnType<typeof useRecorder>

/** Mide lo fuerte que suena, para las ondas. Si el navegador no deja, se graba sin ellas. */
function openMeter(stream: MediaStream): { read: () => number; close: () => void } | null {
  try {
    const context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    context.createMediaStreamSource(stream).connect(analyser)
    void context.resume().catch(() => undefined)
    const samples = new Uint8Array(analyser.fftSize)
    return {
      read: () => {
        analyser.getByteTimeDomainData(samples)
        return levelOf(samples)
      },
      close: () => void context.close().catch(() => undefined),
    }
  } catch {
    return null
  }
}
