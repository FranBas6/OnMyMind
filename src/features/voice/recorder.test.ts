import { describe, expect, it } from 'vitest'

import { audioExtension, formatDuration, microphoneError, supportedFormats } from './recorder'

describe('grabar (plan 09)', () => {
  it('prefiere MP4 con AAC, que suena en todos; si no sabe, WebM', () => {
    expect(supportedFormats(() => true)[0]).toBe('audio/mp4;codecs=mp4a.40.2')
    expect(supportedFormats((type) => type.startsWith('audio/webm'))[0]).toBe(
      'audio/webm;codecs=opus',
    )
    expect(supportedFormats(() => false)).toEqual([])
  })

  it('la extensión va con el formato', () => {
    expect(audioExtension('audio/mp4;codecs=mp4a.40.2')).toBe('m4a')
    expect(audioExtension('audio/webm;codecs=opus')).toBe('webm')
  })

  it('cuenta por qué no hay micrófono', () => {
    expect(microphoneError(new DOMException('', 'NotAllowedError'))).toMatch(/permiso/)
    expect(microphoneError(new DOMException('', 'NotFoundError'))).toMatch(/ningún micrófono/)
    expect(microphoneError(new DOMException('', 'NotReadableError'))).toMatch(/ocupado/)
    expect(microphoneError('otra cosa')).toBe('No se ha podido usar el micrófono.')
  })

  it('la duración, en minutos y segundos', () => {
    expect(formatDuration(7_400)).toBe('0:07')
    expect(formatDuration(299_000)).toBe('4:59')
  })
})
