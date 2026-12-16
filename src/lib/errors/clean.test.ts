import { describe, expect, it } from 'vitest'

import { cleanEvent, cleanText } from './clean'

const ID = '30dce0f0-7723-4c13-92d4-44fb8bd0e063'

describe('cleanText', () => {
  it.each([
    [
      'un JSON que cita una nota',
      `Unexpected token 'h', "hola, la clave es 1234" is not valid JSON`,
    ],
    ['lo compartido con la app', 'https://onmymind.pages.dev/add?text=la clave'],
    ['un email', 'No existe ana@ejemplo.com'],
    ['una invitación', 'https://onmymind.pages.dev/i/7Kp2xQabc'],
    ['una sesión', 'Bearer eyJhbGciOi.eyJzdWIi.firma'],
    ['un id', `/lists/${ID}`],
  ])('tapa %s', (_name, text) => {
    const clean = cleanText(text)
    expect(clean).not.toMatch(/1234|text=|ana@|7Kp2xQabc|eyJ|30dce0f0/)
  })

  it('deja lo que sirve para arreglarlo', () => {
    expect(cleanText("Cannot read properties of undefined (reading 'title')")).toBe(
      "Cannot read properties of undefined (reading 'title')",
    )
    expect(cleanText(`https://onmymind.pages.dev/lists/${ID}?item=${ID}`)).toBe(
      'https://onmymind.pages.dev/lists/[id]',
    )
  })
})

describe('cleanEvent', () => {
  it('lista blanca: solo salen el error, la pantalla y el navegador', () => {
    const secret = 'Regalo de Marta'
    const clean = cleanEvent({
      event_id: 'e1',
      release: 'abc',
      tags: { where: 'screen' },
      user: { email: 'ana@ejemplo.com', ip_address: '1.2.3.4' },
      extra: { item: secret },
      contexts: { state: secret },
      breadcrumbs: [{ message: secret }],
      server_name: 'mac',
      algo_nuevo_de_sentry: secret,
      exception: {
        values: [
          {
            type: 'TypeError',
            value: `No vale "${secret}"`,
            stacktrace: {
              frames: [{ filename: '/assets/a.js?x=1', lineno: 1, colno: 2, vars: { secret } }],
            },
          },
        ],
      },
      request: {
        url: `https://onmymind.pages.dev/search?q=${secret}`,
        headers: { 'User-Agent': 'Safari', Referer: secret, Cookie: secret },
        cookies: secret,
      },
    })

    expect(JSON.stringify(clean)).not.toMatch(/Marta|ana@|1\.2\.3\.4/)
    expect(clean).toEqual({
      event_id: 'e1',
      release: 'abc',
      tags: { where: 'screen' },
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'No vale "…"',
            stacktrace: { frames: [{ filename: '/assets/a.js', lineno: 1, colno: 2 }] },
          },
        ],
      },
      request: {
        url: 'https://onmymind.pages.dev/search',
        headers: { 'User-Agent': 'Safari' },
      },
    })
  })
})
