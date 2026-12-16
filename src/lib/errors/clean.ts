/**
 * Lo que puede salir de la app en un aviso de error (plan 08, paso 7): el error, la pantalla y el
 * navegador. Nunca lo que se escribe (títulos, notas, enlaces), ni quién eres. `cleanEvent` es el
 * último filtro antes de enviar y va con lista blanca: lo que no está aquí no sale.
 */

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const EMAIL = /[^\s@"'<>()=:,;/]+@[^\s@"'<>()=:,;/]+\.[a-z]{2,}/gi
const JWT = /eyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g
/** Un enlace de invitación (`/i/<código>`): con el código se entra en la lista. */
const INVITE = /(\/i\/)[^\s/?#"']+/g
/** Lo que va detrás de «?» o «#»: lo compartido con la app, búsquedas, códigos, URL firmadas. */
const URL_TAIL = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/g
/**
 * Lo entrecomillado: un JSON mal formado cita el texto que falló («Unexpected token 'h', "hola…"»),
 * y podría ser una nota. Las comillas simples se quedan: ahí van nombres del código («'title'»).
 */
const QUOTED = /"[^"]*"|«[^»]*»|“[^”]*”/g

export function cleanText(text: string): string {
  return text
    .replace(QUOTED, '"…"')
    .replace(URL_TAIL, '$1')
    .replace(INVITE, '$1[código]')
    .replace(JWT, '[token]')
    .replace(EMAIL, '[email]')
    .replace(UUID, '[id]')
}

interface ReportFrame {
  filename?: string
  function?: string
  lineno?: number
  colno?: number
  in_app?: boolean
}

/** Lo que se toca de un evento de Sentry (sin sus tipos: su librería solo se carga al fallar). */
interface ReportEvent {
  message?: string
  exception?: {
    values?: {
      type?: string
      value?: string
      mechanism?: unknown
      stacktrace?: { frames?: ReportFrame[] }
    }[]
  }
  request?: { url?: string; headers?: Record<string, string> }
}

/** Los campos de Sentry que no dicen nada de nadie. */
const SAFE_FIELDS = [
  'event_id',
  'timestamp',
  'platform',
  'level',
  'environment',
  'release',
  'sdk',
  'tags',
  'fingerprint',
  'type',
] as const

/** Un evento nuevo, solo con lo permitido. */
export function cleanEvent<T extends object>(event: T): T {
  const source = event as Record<string, unknown> & ReportEvent
  const clean: Record<string, unknown> & ReportEvent = {}
  for (const field of SAFE_FIELDS) {
    if (source[field] !== undefined) clean[field] = source[field]
  }
  if (source.message) clean.message = cleanText(source.message)
  if (source.exception?.values) {
    clean.exception = {
      values: source.exception.values.map(({ type, value, mechanism, stacktrace }) => ({
        ...(type !== undefined && { type }),
        ...(value !== undefined && { value: cleanText(value) }),
        ...(mechanism !== undefined && { mechanism }),
        ...(stacktrace?.frames && {
          stacktrace: {
            frames: stacktrace.frames.map((frame) => ({
              ...(frame.filename !== undefined && { filename: cleanText(frame.filename) }),
              ...(frame.function !== undefined && { function: frame.function }),
              ...(frame.lineno !== undefined && { lineno: frame.lineno }),
              ...(frame.colno !== undefined && { colno: frame.colno }),
              ...(frame.in_app !== undefined && { in_app: frame.in_app }),
            })),
          },
        }),
      })),
    }
  }
  if (source.request) {
    const userAgent = source.request.headers?.['User-Agent']
    clean.request = {
      // Solo la ruta: detrás va lo que se busca o se comparte.
      ...(source.request.url && { url: cleanText(source.request.url.replace(/[?#].*$/s, '')) }),
      ...(userAgent && { headers: { 'User-Agent': userAgent } }),
    }
  }
  return clean as T
}
