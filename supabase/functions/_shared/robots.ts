// El `robots.txt` de una web (QA H43): antes de leer una página, OnMyMindBot mira si la web lo
// permite, como manda el estándar (RFC 9309). Sin dependencias, para que lo prueben Deno y Vitest.

/** El nombre con el que se busca su grupo en el `robots.txt` (el del User-Agent, en minúsculas). */
export const ROBOTS_AGENT = 'onmymindbot'

interface Rule {
  allow: boolean
  pattern: string
}

/**
 * Las reglas que valen para `agent`: las de los grupos que lo nombran o, si ninguno, las de `*`.
 * Varios grupos para el mismo agente se juntan.
 */
function rulesFor(robots: string, agent: string): Rule[] {
  const mine: Rule[] = []
  const anyone: Rule[] = []
  let agents: string[] = []
  let inRules = false
  let named = false
  for (const raw of robots.split(/\r?\n|\r/)) {
    const line = raw.replace(/#.*/, '').trim()
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    if (key === 'user-agent') {
      // Un `user-agent` tras reglas abre otro grupo.
      if (inRules) agents = []
      inRules = false
      agents.push(value.toLowerCase())
      continue
    }
    if (key !== 'allow' && key !== 'disallow') continue
    inRules = true
    // `Disallow:` vacío no prohíbe nada.
    if (value === '') continue
    const rule = { allow: key === 'allow', pattern: value }
    if (agents.includes(agent)) {
      named = true
      mine.push(rule)
    }
    if (agents.includes('*')) anyone.push(rule)
  }
  return named ? mine : anyone
}

/** Si `pattern` (con `*` y `$` al final) casa con el principio de `path`. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const body = anchored ? pattern.slice(0, -1) : pattern
  const source = body
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${source}${anchored ? '$' : ''}`).test(path)
}

/**
 * Si `robots` deja a `agent` leer `path` (la ruta con su `?query`). Gana la regla más larga que
 * casa; si empatan, la que permite. `/robots.txt` siempre se puede leer.
 */
export function robotsAllows(robots: string, path: string, agent = ROBOTS_AGENT): boolean {
  if (path === '/robots.txt') return true
  let best: Rule | null = null
  for (const rule of rulesFor(robots, agent)) {
    if (!matches(rule.pattern, path)) continue
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow)
    ) {
      best = rule
    }
  }
  return best?.allow ?? true
}
