/** `keepalive` admite cuerpos de hasta 64 KB en total; se deja margen. */
const KEEPALIVE_MAX_BODY = 60_000

/**
 * Si la página se está yendo (recargar, cerrar la pestaña, navegar fuera). Al recargar con ⌘R,
 * `pagehide` llega con la página aún «visible» y `visibilitychange` después, así que la
 * visibilidad sola no basta (QA H24, visto por Fran en su Chrome). Este módulo se carga con el
 * cliente, al arrancar, y escucha antes que los campos que guardan en `pagehide`. Si la página
 * vuelve de la caché atrás/adelante (`pageshow`), deja de irse.
 */
let leaving = false
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pagehide',
    () => {
      leaving = true
    },
    { capture: true },
  )
  window.addEventListener('pageshow', () => {
    leaving = false
  })
}

/**
 * Lo que se escribe con la página escondida o yéndose (el título o las notas a medio guardar,
 * QA H24) sale con `keepalive`: el navegador lo termina aunque la página se descargue. Solo
 * escrituras con un cuerpo de texto pequeño; lo demás, como siempre.
 */
export const keepaliveWhenHidden: typeof fetch = (input, init) => {
  const write = init?.method !== undefined && init.method !== 'GET' && init.method !== 'HEAD'
  const small = typeof init?.body === 'string' && init.body.length < KEEPALIVE_MAX_BODY
  if ((leaving || document.visibilityState === 'hidden') && write && small) {
    return fetch(input, { ...init, keepalive: true })
  }
  return fetch(input, init)
}
