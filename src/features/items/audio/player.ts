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
  /** 1, 1,5 o 2: se recuerda para el siguiente (diseño 32). */
  rate: number
}

const RATES = [1, 1.5, 2]
const RATE_KEY = 'omm.audioRate'

function savedRate(): number {
  try {
    const rate = Number(window.localStorage.getItem(RATE_KEY))
    return RATES.includes(rate) ? rate : 1
  } catch {
    return 1
  }
}

let state: PlayerState = {
  id: null,
  playing: false,
  timeMs: 0,
  failedId: null,
  rate: savedRate(),
}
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
  // La de por defecto, que es a la que vuelve al cargar otro.
  audio.defaultPlaybackRate = state.rate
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

function load(id: string, url: string) {
  if (state.id === id) return
  player().src = url
  update({ id, timeMs: 0, failedId: null })
}

/** Ir a un punto: si no es el que sonaba, se queda en pausa ahí. */
export function seekAudio(id: string, url: string, timeMs: number): void {
  const audio = player()
  if (state.id !== id) {
    audio.pause()
    load(id, url)
  }
  audio.currentTime = timeMs / 1000
  update({ timeMs })
}

/** 1× → 1,5× → 2× → 1×. */
export function cycleRate(): void {
  const rate = RATES[(RATES.indexOf(state.rate) + 1) % RATES.length] ?? 1
  const audio = player()
  audio.defaultPlaybackRate = rate
  audio.playbackRate = rate
  update({ rate })
  try {
    window.localStorage.setItem(RATE_KEY, String(rate))
  } catch {
    // Sin almacenamiento, vale hasta cerrar.
  }
}

/** Escuchar o parar. `url` ya tiene que estar: el iPhone solo deja sonar dentro del toque. */
export function toggleAudio(id: string, url: string): void {
  const audio = player()
  if (state.id === id && state.playing) {
    audio.pause()
    return
  }
  load(id, url)
  audio.play().catch((error: unknown) => {
    // Cambiar a otro antes de que empiece este no es un fallo.
    if (error instanceof DOMException && error.name === 'AbortError') return
    update({ id: null, playing: false, timeMs: 0, failedId: id })
  })
}

/** Para uno si es el que suena: al quitarlo. */
export function stopAudioOf(id: string): void {
  if (state.id === id) player().pause()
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
