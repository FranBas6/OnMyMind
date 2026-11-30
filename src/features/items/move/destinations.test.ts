import { describe, expect, it } from 'vitest'

import { canMoveBetween } from './destinations'

const mine = { id: 'casa', isOwner: true, ownerId: 'yo' }
const anaSuper = { id: 'super', isOwner: false, ownerId: 'ana' }
const anaCasa = { id: 'casa-ana', isOwner: false, ownerId: 'ana' }
const beaViajes = { id: 'viajes', isOwner: false, ownerId: 'bea' }

describe('canMoveBetween (QA, opción b de Fran)', () => {
  it('lo tuyo va a donde quieras', () => {
    expect(canMoveBetween(mine, anaSuper)).toBe(true)
    expect(canMoveBetween(mine, mine)).toBe(true)
  })

  it('de una lista de otra persona, solo a sus listas o dentro de la misma', () => {
    expect(canMoveBetween(anaSuper, anaSuper)).toBe(true)
    expect(canMoveBetween(anaSuper, anaCasa)).toBe(true)
    expect(canMoveBetween(anaSuper, mine)).toBe(false)
    expect(canMoveBetween(anaSuper, beaViajes)).toBe(false)
  })

  it('sin saber el dueño (caché antigua), solo dentro de la misma lista', () => {
    const old = { id: 'super', isOwner: false }
    expect(canMoveBetween(old, { id: 'super' })).toBe(true)
    expect(canMoveBetween(old, { id: 'casa-ana' })).toBe(false)
  })
})
