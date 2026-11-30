import { describe, expect, it } from 'vitest'

import { dateSuggestion } from './dateSuggestion'

// Viernes 20 de noviembre de 2026, a mediodía (la escena del diseño 31).
const NOW = new Date(2026, 10, 20, 12, 0)

describe('dateSuggestion (QA H03)', () => {
  it('con día y hora', () => {
    expect(dateSuggestion('Llamar al dentista mañana a las 10', NOW)).toBe(
      '¿Es para el sáb 21 nov a las 10:00?',
    )
  })

  it('solo con día', () => {
    expect(dateSuggestion('Renovar el DNI el martes', NOW)).toBe('¿Es para el mar 24 nov?')
  })

  it('sin fecha, nada', () => {
    expect(dateSuggestion('Comprar pilas AA', NOW)).toBeNull()
  })

  it('lo que se repite no se sugiere', () => {
    expect(dateSuggestion('Sacar la basura cada martes', NOW)).toBeNull()
  })
})
