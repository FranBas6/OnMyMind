import { describe, expect, it } from 'vitest'

import { checkedEachMorning } from './dailyCheck'

describe('checkedEachMorning (QA H43)', () => {
  it.each([
    'https://www.amazon.es/dp/B0C1',
    'https://amazon.com/gp/product/X',
    'https://www.amazon.co.uk/dp/B0',
    'https://smile.amazon.de/x',
    'https://amzn.to/3abc',
    'https://amzn.eu/d/abc',
    'https://a.co/d/xyz',
  ])('Amazon no: %s', (url) => {
    expect(checkedEachMorning(url)).toBe(false)
  })

  it.each([
    'https://www.ikea.com/es/es/p/x',
    'https://www.pccomponentes.com/x',
    'https://notamazon.es/x',
    'https://www.amazonas-viajes.com/x',
    'https://example.com/?r=https://www.amazon.es/dp/B0',
  ])('las demás sí: %s', (url) => {
    expect(checkedEachMorning(url)).toBe(true)
  })
})
