import { describe, expect, it } from 'vitest'

import {
  formatDuration,
  levelOf,
  permissionHelp,
  recorderProblem,
  recordingFormat,
  summarizePeaks,
} from './recorder'

describe('grabar (plan 09)', () => {
  it('prefiere MP4 con AAC, que suena en todos; si no sabe, WebM', () => {
    expect(recordingFormat(() => true)).toBe('audio/mp4;codecs=mp4a.40.2')
    expect(recordingFormat((type) => type.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus')
    expect(recordingFormat(() => false)).toBeUndefined()
  })

  it('por qué no hay micrófono', () => {
    expect(recorderProblem(new DOMException('', 'NotAllowedError'))).toBe('denied')
    expect(recorderProblem(new DOMException('', 'NotFoundError'))).toBe('missing')
    expect(recorderProblem(new DOMException('', 'NotReadableError'))).toBe('busy')
    expect(recorderProblem('otra cosa')).toBe('failed')
  })

  it('cómo volver a dar el permiso: instalada no hay barra de direcciones', () => {
    expect(permissionHelp('iPhone', false)).toMatch(/junto a la dirección/)
    expect(permissionHelp('iPhone', true)).not.toMatch(/dirección/)
    expect(permissionHelp('móvil', true)).toMatch(/icono de OnMyMind/)
    expect(permissionHelp('ordenador', true)).toMatch(/activa Micrófono/)
  })

  it('la duración, en minutos y segundos', () => {
    expect(formatDuration(7_400)).toBe('0:07')
    expect(formatDuration(299_000)).toBe('4:59')
  })

  it('las ondas: el silencio es 0, nunca pasan de 100, y se guardan 48', () => {
    expect(levelOf(new Uint8Array(64).fill(128))).toBe(0)
    expect(levelOf(new Uint8Array(64).fill(255))).toBe(100)
    const peaks = summarizePeaks(Array.from({ length: 3000 }, (_, i) => (i === 2999 ? 90 : 10)))
    expect(peaks).toHaveLength(48)
    expect(peaks.at(-1)).toBe(90)
    expect(summarizePeaks([5, 6])).toEqual([5, 6])
  })
})
