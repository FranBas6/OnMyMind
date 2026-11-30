import { afterEach, describe, expect, it, vi } from 'vitest'

import { keepaliveWhenHidden } from './keepalive'

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
}

describe('keepaliveWhenHidden (QA H24)', () => {
  afterEach(() => {
    setVisibility('visible')
    vi.unstubAllGlobals()
  })

  const stub = () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('con la página escondida, una escritura pequeña sale con keepalive', async () => {
    const fetchMock = stub()
    setVisibility('hidden')
    await keepaliveWhenHidden('/rest/v1/items', { method: 'PATCH', body: '{"title":"x"}' })
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ keepalive: true })
  })

  it('con la página a la vista, como siempre', async () => {
    const fetchMock = stub()
    await keepaliveWhenHidden('/rest/v1/items', { method: 'PATCH', body: '{"title":"x"}' })
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty('keepalive')
  })

  it('al recargar, desde pagehide, aunque la página siga visible', async () => {
    const fetchMock = stub()
    window.dispatchEvent(new Event('pagehide'))
    await keepaliveWhenHidden('/rest/v1/items', { method: 'PATCH', body: '{"title":"x"}' })
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ keepalive: true })
    // Si vuelve de la caché atrás/adelante, ya no se está yendo.
    window.dispatchEvent(new Event('pageshow'))
    await keepaliveWhenHidden('/rest/v1/items', { method: 'PATCH', body: '{"title":"x"}' })
    expect(fetchMock.mock.calls[1]?.[1]).not.toHaveProperty('keepalive')
  })

  it('escondida, ni las lecturas ni los cuerpos grandes', async () => {
    const fetchMock = stub()
    setVisibility('hidden')
    await keepaliveWhenHidden('/rest/v1/items', { method: 'GET' })
    await keepaliveWhenHidden('/storage/v1/object', { method: 'POST', body: 'x'.repeat(70_000) })
    expect(fetchMock.mock.calls[0]?.[1]).not.toHaveProperty('keepalive')
    expect(fetchMock.mock.calls[1]?.[1]).not.toHaveProperty('keepalive')
  })
})
