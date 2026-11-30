/** `keepalive` admite cuerpos de hasta 64 KB en total; se deja margen. */
const KEEPALIVE_MAX_BODY = 60_000

/**
 * Lo que se escribe con la página escondida o cerrándose (el título o las notas a medio guardar,
 * QA H24) sale con `keepalive`: el navegador lo termina aunque la página se descargue. Solo
 * escrituras con un cuerpo de texto pequeño; lo demás, como siempre.
 */
export const keepaliveWhenHidden: typeof fetch = (input, init) => {
  const write = init?.method !== undefined && init.method !== 'GET' && init.method !== 'HEAD'
  const small = typeof init?.body === 'string' && init.body.length < KEEPALIVE_MAX_BODY
  if (document.visibilityState === 'hidden' && write && small) {
    return fetch(input, { ...init, keepalive: true })
  }
  return fetch(input, init)
}
