import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./config', () => ({
  SENTRY_DSN: 'https://clave@o1.ingest.de.sentry.io/42',
  REPORT_HOST: 'onmymind.pages.dev',
}))

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Sentry de verdad: lo que sale por la red', () => {
  it('lleva el error y dónde fue, y nada de lo escrito ni de quién es', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    window.history.replaceState({}, '', '/i/7Kp2xQabc?text=Regalo%20de%20Marta#secreto')
    document.title = 'Regalos de Marta · OnMyMind'
    const { capture } = await import('./sentry')

    capture(new TypeError('No vale "Regalo de Marta" de ana@ejemplo.com'), 'screen')

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalled()
    })
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    const body =
      typeof init.body === 'string' ? init.body : new TextDecoder().decode(init.body as Uint8Array)
    expect(url).toContain('https://o1.ingest.de.sentry.io/api/42/envelope/')
    expect(body).toContain('TypeError')
    expect(body).toContain('"where":"screen"')
    // Sin esto, Sentry apunta la IP desde la que llega el aviso, aunque no se envíe.
    expect(body).toContain('"infer_ip":"never"')
    expect(body).not.toMatch(/Marta|ana@|7Kp2xQabc|secreto|text=|ip_address|infer_ip":"auto/)
  })
})
