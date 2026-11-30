/**
 * Cloudflare Turnstile (QA H16): el comprobante de que no es un robot que Supabase Auth pide al
 * entrar con contraseña, crear la cuenta o pedir un código, para frenar a quien prueba contraseñas
 * o códigos a lo bruto. Un widget invisible que se ejecuta al pedirlo: casi siempre no se ve nada;
 * si Cloudflare duda, aparece abajo una casilla para pulsar. Cada comprobante vale una vez.
 *
 * Sin `VITE_TURNSTILE_SITE_KEY`, no hace nada y devuelve `undefined`: Supabase sin captcha lo
 * ignora. En local se usan las claves de prueba de Cloudflare, que siempre aprueban.
 */

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
/** Lo que tarda como mucho en dar el comprobante (incluida la casilla, si sale). */
const TIMEOUT_MS = 60_000

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  execute: (widgetId: string) => void
  reset: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let scriptLoading: Promise<TurnstileApi> | undefined

function loadScript(): Promise<TurnstileApi> {
  scriptLoading ??= new Promise<TurnstileApi>((resolve, reject) => {
    if (window.turnstile) {
      resolve(window.turnstile)
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile)
      else reject(new Error('Turnstile no cargó'))
    }
    script.onerror = () => {
      scriptLoading = undefined
      reject(new Error('Turnstile no cargó'))
    }
    document.head.append(script)
  })
  return scriptLoading
}

/** La clave pública del widget, o `undefined` si no hay captcha en este entorno. */
export function captchaSiteKey(): string | undefined {
  const key = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? ''
  // Vacía cuenta como sin clave.
  return key === '' ? undefined : key
}

/**
 * Un comprobante nuevo para una sola llamada a Supabase Auth, o `undefined` si no hay captcha.
 * Si no se puede conseguir (sin red, bloqueado), lanza: la llamada fallaría igual sin él.
 */
export async function getCaptchaToken(): Promise<string | undefined> {
  const sitekey = captchaSiteKey()
  if (!sitekey) return undefined
  const turnstile = window.turnstile ?? (await loadScript())

  // Abajo y centrado, por encima de todo: solo se ve si Cloudflare pide pulsar la casilla.
  const container = document.createElement('div')
  container.dataset.captcha = 'turnstile'
  container.style.cssText =
    'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100'
  document.body.append(container)

  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error('La comprobación tardó demasiado'))
      }, TIMEOUT_MS)
      const widgetId = turnstile.render(container, {
        sitekey,
        execution: 'execute',
        appearance: 'interaction-only',
        language: 'es',
        callback: (token: string) => {
          window.clearTimeout(timer)
          resolve(token)
        },
        'error-callback': () => {
          window.clearTimeout(timer)
          reject(new Error('No se pudo comprobar que no eres un robot'))
        },
      })
      turnstile.execute(widgetId)
    })
  } finally {
    container.remove()
  }
}
