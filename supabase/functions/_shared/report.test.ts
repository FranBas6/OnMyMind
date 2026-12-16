import { describe, expect, it, vi } from 'vitest'

import { reportFailure } from './report'

const cloud = {
  dsn: 'https://clave@o1.ingest.de.sentry.io/42',
  supabaseUrl: 'https://abc.supabase.co',
}

describe('reportFailure (plan 08, paso 7)', () => {
  it('envía la función, el paso y el código; nunca el mensaje', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    const error = { code: '42501', message: 'fila de ana@ejemplo.com' }
    await reportFailure('prueba-a', 'claim', error, { ...cloud, send })

    const [url, body] = send.mock.calls[0] as [string, string]
    expect(url).toBe(
      'https://o1.ingest.de.sentry.io/api/42/envelope/?sentry_key=clave&sentry_version=7',
    )
    expect(body).toContain('42501')
    expect(body).not.toContain('ana@')
    expect(body).toContain('"infer_ip":"never"')
    expect(body.split('\n')).toHaveLength(3)
  })

  it('un fallo que dura avisa una vez por hora', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    for (const minutes of [0, 1, 59, 61]) {
      await reportFailure('prueba-b', 'verify', new Error('x'), {
        ...cloud,
        send,
        now: minutes * 60_000,
      })
    }
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('en local no, y si Sentry falla no rompe nada', async () => {
    const send = vi.fn().mockRejectedValue(new Error('caído'))
    await reportFailure('prueba-c', 'x', new Error('x'), {
      ...cloud,
      send,
      supabaseUrl: 'http://127.0.0.1:54321',
    })
    expect(send).not.toHaveBeenCalled()
    await expect(
      reportFailure('prueba-c', 'x', new Error('x'), { ...cloud, send }),
    ).resolves.toBeUndefined()
    expect(send).toHaveBeenCalledTimes(1)
  })
})
