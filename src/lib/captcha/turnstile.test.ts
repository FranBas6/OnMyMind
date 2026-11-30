import { afterEach, describe, expect, it, vi } from 'vitest'

import { getCaptchaToken } from './turnstile'

describe('getCaptchaToken (QA H16)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    delete window.turnstile
  })

  it('sin clave de sitio no hay captcha: undefined, sin cargar nada', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '')
    await expect(getCaptchaToken()).resolves.toBeUndefined()
    expect(document.querySelector('script[src*="turnstile"]')).toBeNull()
  })

  it('con clave, el comprobante que da Turnstile, y el widget se quita al terminar', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '1x00000000000000000000AA')
    let callback: ((token: string) => void) | undefined
    window.turnstile = {
      render: vi.fn((_container: HTMLElement, options: Record<string, unknown>) => {
        callback = options.callback as (token: string) => void
        expect(options).toMatchObject({ sitekey: '1x00000000000000000000AA', execution: 'execute' })
        return 'widget-1'
      }),
      execute: vi.fn(() => {
        callback?.('token-de-prueba')
      }),
      reset: vi.fn(),
    }

    await expect(getCaptchaToken()).resolves.toBe('token-de-prueba')
    expect(window.turnstile.execute).toHaveBeenCalledWith('widget-1')
    expect(document.querySelector('[data-captcha="turnstile"]')).toBeNull()
  })

  it('si Turnstile da error, lanza', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '1x00000000000000000000AA')
    let onError: (() => void) | undefined
    window.turnstile = {
      render: vi.fn((_container: HTMLElement, options: Record<string, unknown>) => {
        onError = options['error-callback'] as () => void
        return 'widget-2'
      }),
      execute: vi.fn(() => {
        onError?.()
      }),
      reset: vi.fn(),
    }
    await expect(getCaptchaToken()).rejects.toThrow('No se pudo comprobar que no eres un robot')
  })
})
