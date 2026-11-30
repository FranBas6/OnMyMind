import { describe, expect, it } from 'vitest'

import { robotsAllows } from './robots'

describe('robotsAllows (QA H43)', () => {
  it('sin reglas, todo se puede leer', () => {
    expect(robotsAllows('', '/dp/B0')).toBe(true)
    expect(robotsAllows('User-agent: *\nDisallow:', '/dp/B0')).toBe(true)
  })

  it('las reglas de `*` valen si nadie nombra a OnMyMindBot', () => {
    const robots = 'User-agent: *\nDisallow: /checkout/\nDisallow: /search'
    expect(robotsAllows(robots, '/checkout/pago')).toBe(false)
    expect(robotsAllows(robots, '/search?q=silla')).toBe(false)
    expect(robotsAllows(robots, '/p/silla-123')).toBe(true)
  })

  it('el grupo de OnMyMindBot manda sobre el de `*`', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /',
      '',
      'User-agent: OnMyMindBot',
      'Allow: /p/',
      'Disallow: /',
    ].join('\n')
    expect(robotsAllows(robots, '/p/silla')).toBe(true)
    expect(robotsAllows(robots, '/cuenta')).toBe(false)
  })

  it('una web que prohíbe todo a OnMyMindBot', () => {
    const robots = 'User-agent: GoogleBot\nAllow: /\n\nUser-agent: onmymindbot\nDisallow: /'
    expect(robotsAllows(robots, '/p/silla')).toBe(false)
  })

  it('varios agentes en un grupo, comentarios y mayúsculas', () => {
    const robots = 'User-Agent: otrobot\nUSER-AGENT: OnMyMindBot # nosotros\nDISALLOW: /privado'
    expect(robotsAllows(robots, '/privado/x')).toBe(false)
    expect(robotsAllows(robots, '/publico')).toBe(true)
  })

  it('gana la regla más larga; si empatan, la que permite', () => {
    const robots = 'User-agent: *\nDisallow: /tienda\nAllow: /tienda/productos'
    expect(robotsAllows(robots, '/tienda/productos/1')).toBe(true)
    expect(robotsAllows(robots, '/tienda/cuenta')).toBe(false)
    expect(robotsAllows('User-agent: *\nDisallow: /a\nAllow: /a', '/a')).toBe(true)
  })

  it('comodines: `*` y `$`', () => {
    const robots = 'User-agent: *\nDisallow: /*?sort=\nDisallow: /*.pdf$'
    expect(robotsAllows(robots, '/sillas?sort=precio')).toBe(false)
    expect(robotsAllows(robots, '/manual.pdf')).toBe(false)
    expect(robotsAllows(robots, '/manual.pdf?v=2')).toBe(true)
    expect(robotsAllows(robots, '/sillas')).toBe(true)
  })

  it('/robots.txt siempre se puede leer', () => {
    expect(robotsAllows('User-agent: *\nDisallow: /', '/robots.txt')).toBe(true)
  })
})
