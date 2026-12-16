// Avisos a Sentry de los fallos de las funciones (plan 08, paso 7): los avisos y los precios corren
// solos, y si fallan no lo ve nadie. Sin librería: un aviso es una petición. Solo sale el nombre de
// la función, el paso y el código del error; el detalle se queda en los registros de Supabase.

/** El mismo proyecto que la app (`src/lib/errors/config.ts`). No es secreta. Vacía = apagado. */
export const SENTRY_DSN =
  'https://72c39fd3367f711fedb7d8057523ce3d@o4512611429842944.ingest.de.sentry.io/4512611434233937' as string

/** `send-reminders` corre cada minuto: un fallo que dura no puede gastar el cupo del mes. */
const QUIET_MS = 60 * 60 * 1000
const lastSent = new Map<string, number>()

interface Options {
  dsn?: string
  supabaseUrl?: string
  send?: (url: string, body: string) => Promise<unknown>
  now?: number
}

/** El código de Postgres si lo trae; si no, el tipo del error. Nunca su mensaje. */
function kindOf(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    if (typeof error.code === 'string' && /^[0-9A-Z]{5,8}$/.test(error.code)) return error.code
  }
  return error instanceof Error ? error.name : 'Error'
}

/** Avisa de que `step` ha fallado en `fn`. Nunca lanza: avisar no puede romper la función. */
export async function reportFailure(
  fn: string,
  step: string,
  error: unknown,
  {
    dsn = SENTRY_DSN,
    supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '',
    send = (url, body) =>
      fetch(url, { method: 'POST', body, signal: AbortSignal.timeout(3000) }).then((response) =>
        response.body?.cancel(),
      ),
    now = Date.now(),
  }: Options = {},
): Promise<void> {
  try {
    // Solo desde la nube: en local, la consola.
    if (dsn === '' || !new URL(supabaseUrl).hostname.endsWith('.supabase.co')) return
    const kind = kindOf(error)
    const key = `${fn}/${step}/${kind}`
    if (now - (lastSent.get(key) ?? -Infinity) < QUIET_MS) return
    lastSent.set(key, now)

    const { username, host, pathname, protocol } = new URL(dsn)
    const id = crypto.randomUUID().replaceAll('-', '')
    const event = {
      event_id: id,
      timestamp: now / 1000,
      platform: 'javascript',
      // Sin esto, Sentry apunta la IP desde la que llega el aviso.
      sdk: { name: 'onmymind.functions', version: '1', settings: { infer_ip: 'never' } },
      level: 'error',
      environment: 'production',
      tags: { where: fn, step },
      fingerprint: ['function', fn, step, kind],
      exception: { values: [{ type: `${fn}: ${step}`, value: kind }] },
    }
    const body = [{ event_id: id }, { type: 'event' }, event].map((part) => JSON.stringify(part))
    await send(
      `${protocol}//${host}/api${pathname}/envelope/?sentry_key=${username}&sentry_version=7`,
      body.join('\n'),
    )
  } catch {
    // Sentry caído o una dirección mala: queda en los registros de Supabase.
  }
}
