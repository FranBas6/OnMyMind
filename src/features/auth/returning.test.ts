import { beforeEach, describe, expect, it } from 'vitest'

import { hasSignedInHere, markSignedInHere } from './returning'

describe('returning (QA H01)', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('un navegador nuevo no ha entrado nunca', () => {
    expect(hasSignedInHere()).toBe(false)
  })

  it('tras entrar, se recuerda', () => {
    markSignedInHere()
    expect(hasSignedInHere()).toBe(true)
  })
})
