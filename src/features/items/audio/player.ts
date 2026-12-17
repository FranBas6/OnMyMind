import { useSyncExternalStore } from 'react'

/**
 * El reproductor de los audios (plan 09): uno para toda la app, así que al escuchar otro se para el
 * que sonaba, y sigue sonando al abrir la ficha desde la fila.
 */
interface PlayerState {
  /** El audio cargado, suene o esté en pausa. */
  id: string | null
  playing: boolean
  timeMs: number
  /** El que no se pudo reproducir (sin conexión, o un formato que este aparato no conoce). */
  failedId: string | null
}

const IDLE: PlayerState = { id: null, playing: false, timeMs: 0, failedId: null }
let state = IDLE
let element: HTMLAudioElement | undefined
const listeners = new Set<() => void>()

function update(change: Partial<PlayerState>) {
  state = { ...state, ...change }
  for (const listener of listeners) listener()
}

function player(): HTMLAudioElement {
  if (element) return element
  const audio = new Audio()
  audio.preload = 'auto'
  audio.addEventListener('timeupdate', () => {
    if (state.playing) update({ timeMs: audio.currentTime * 1000 })
  })
  audio.addEventListener('play', () => {
    update({ playing: true })
  })
  audio.addEventListener('pause', () => {
    update({ playing: false })
  })
  audio.addEventListener('ended', () => {
    update({ playing: false, timeMs: 0, id: null })
  })
  element = audio
  return audio
}

/** Escuchar o parar. `url` ya tiene que estar: el iPhone solo deja sonar dentro del toque. */
export function toggleAudio(id: string, url: string): void {
  const audio = player()
  if (state.id === id && state.playing) {
    audio.pause()
    return
  }
  if (state.id !== id) {
    audio.src = url
    update({ id, timeMs: 0, failedId: null })
  }
  audio.play().catch((error: unknown) => {
    // Cambiar a otro antes de que empiece este no es un fallo.
    if (error instanceof DOMException && error.name === 'AbortError') return
    update({ id: null, playing: false, timeMs: 0, failedId: id })
  })
}

/** Para lo que suene: al empezar a grabar, para que no se cuele en la grabación. */
export function stopAudio(): void {
  element?.pause()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePlayer(): PlayerState {
  return useSyncExternalStore(subscribe, () => state)
}
