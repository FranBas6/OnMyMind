import { beforeEach, describe, expect, it, vi } from 'vitest'

import { reportError, reportQueryError, setReportingForTests } from './report'

const capture = vi.fn()
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  capture.mockReset()
  setReportingForTests(capture)
})

describe('reportError', () => {
  it('avisa de un error, con dónde fue', async () => {
    const error = new TypeError('x is undefined')
    reportError(error, 'screen')
    await settle()
    expect(capture).toHaveBeenCalledWith(error, 'screen', undefined)
  })

  it('de la base, solo el código: ni el mensaje ni el detalle, que citan los valores', async () => {
    reportError(
      {
        code: '23514',
        message: 'falla "Regalo de Marta"',
        details: 'Failing row (Regalo de Marta)',
      },
      'cambio items/create',
    )
    await settle()
    const [error, where, fingerprint] = capture.mock.calls[0] as [Error, string, string[]]
    expect(error.message).toBe('La base contestó 23514')
    expect(`${error.message}${error.stack ?? ''}`).not.toContain('Marta')
    expect(where).toBe('cambio items/create')
    expect(fingerprint).toEqual(['database', '23514', 'cambio items/create'])
  })

  it.each([
    ['sin conexión', new TypeError('Failed to fetch')],
    ['la sesión caducada', { code: 'PGRST301', message: 'JWT expired' }],
    ['una petición cancelada', new DOMException('x', 'AbortError')],
    ['algo que no es un error', 'texto'],
    ['una extensión', Object.assign(new Error('x'), { stack: 'at chrome-extension://abc/x.js' })],
  ])('no avisa: %s', async (_name, error) => {
    reportError(error, 'window')
    await settle()
    expect(capture).not.toHaveBeenCalled()
  })

  it('como mucho cinco por visita', async () => {
    for (let i = 0; i < 9; i++) reportError(new Error(String(i)), 'window')
    await settle()
    expect(capture).toHaveBeenCalledTimes(5)
  })

  it('apagado fuera de la web publicada', async () => {
    setReportingForTests(capture, false)
    reportError(new Error('x'), 'window')
    await settle()
    expect(capture).not.toHaveBeenCalled()
  })
})

describe('reportQueryError', () => {
  it('lo que ya cuenta su pantalla (una contraseña mala) no avisa; la base, sí', async () => {
    reportQueryError(new Error('Invalid login credentials'), 'cambio auth')
    reportQueryError({ code: 'invalid_credentials', message: 'x' }, 'cambio auth')
    reportQueryError({ code: '42703', message: 'x' }, 'consulta items')
    await settle()
    expect(capture).toHaveBeenCalledTimes(1)
  })
})
