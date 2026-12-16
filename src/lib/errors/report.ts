import { isNetworkError } from '@/lib/query/errors'

import { REPORT_HOST, SENTRY_DSN } from './config'

/**
 * Avisos de los fallos de la app a Sentry (plan 08, paso 7), para enterarse aunque nadie lo cuente.
 * Solo errores, y limpios (`clean.ts`): ni lo que se escribe ni quién eres. Sin conexión no se
 * avisa: quedarse sin red no es un fallo de la app.
 */

/** Un fallo en bucle no puede gastar el cupo del mes: como mucho, estos por visita. */
const MAX_PER_VISIT = 5
const DB_CODE = /^(?:[0-9A-Z]{5}|PGRST\d{3})$/

/**
 * Lo que contesta la base sin que falle nada: la sesión caducada (PGRST30x), un límite con su aviso
 * (54000) y una dirección con un id que no es un id (22P02).
 */
const EXPECTED_CODES = /^(?:PGRST30\d|54000|22P02)$/

type Capture = (error: Error, where: string, fingerprint?: string[]) => void

let sent = 0
let load = (): Promise<Capture> => import('./sentry').then((module) => module.capture)
let enabled = () => SENTRY_DSN !== '' && window.location.hostname === REPORT_HOST

/** Un error de la base (Postgres o PostgREST): trae `code`. */
function databaseCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('code' in error)) return null
  return typeof error.code === 'string' && DB_CODE.test(error.code) ? error.code : null
}

/** Avisa de un error que no debería pasar. `where` es fijo, del código: nunca lleva datos. */
export function reportError(error: unknown, where: string): void {
  if (!enabled() || sent >= MAX_PER_VISIT || isNetworkError(error)) return
  const code = databaseCode(error)
  if (code !== null) {
    if (EXPECTED_CODES.test(code)) return
    // Uno nuevo, con el código y nada más: el mensaje y el detalle de Postgres citan los valores.
    const clean = new Error(`La base contestó ${code}`)
    clean.name = 'DatabaseError'
    send(clean, where, ['database', code, where])
    return
  }
  // Sin un `Error` no hay qué mirar: «Script error.» de otra web, una promesa rechazada sin motivo.
  if (!(error instanceof Error) || error.name === 'AbortError') return
  // Las extensiones del navegador, que no son la app.
  if (/(?:chrome|moz|safari(?:-web)?)-extension:/.test(error.stack ?? '')) return
  send(error, where)
}

/**
 * El fallo de una consulta o de un cambio: de la base, o al leer lo que contesta (zod, un tipo que
 * no era). Los demás (contraseña mala, la función de enlaces…) ya los cuenta su pantalla.
 */
export function reportQueryError(error: unknown, where: string): void {
  const unexpected =
    databaseCode(error) !== null ||
    (error instanceof Error &&
      /^(?:\$?ZodError|TypeError|RangeError|ReferenceError)$/.test(error.name))
  if (unexpected) reportError(error, where)
}

function send(error: Error, where: string, fingerprint?: string[]) {
  sent += 1
  load()
    .then((capture) => {
      capture(error, where, fingerprint)
    })
    // Bloqueado o sin red: se vive igual.
    .catch(() => undefined)
}

/** Lo que no captura nadie: errores sueltos y promesas rechazadas. Se llama una vez, al arrancar. */
export function watchErrors(): void {
  window.addEventListener('error', (event) => {
    reportError(event.error, 'window')
  })
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, 'promise')
  })
}

/** Para los tests: encendido, con otro envío y la cuenta a cero. */
export function setReportingForTests(capture: Capture, on = true): void {
  sent = 0
  load = () => Promise.resolve(capture)
  enabled = () => on
}
