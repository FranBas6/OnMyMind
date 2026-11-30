import { describe, expect, it } from 'vitest'

import { showsWelcome } from './welcome'

describe('showsWelcome (QA H04)', () => {
  it('solo las cuentas nuevas y sin cerrarla', () => {
    expect(showsWelcome('2026-12-01T10:00:00Z', false)).toBe(true)
    expect(showsWelcome('2026-12-01T10:00:00Z', true)).toBe(false)
    expect(showsWelcome('2026-11-29T23:59:59Z', false)).toBe(false)
    expect(showsWelcome(undefined, false)).toBe(false)
  })
})
