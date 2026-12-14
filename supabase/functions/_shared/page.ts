// Descargar una página como lo hace OnMyMind (04 §fetch-metadata), compartido por `fetch-metadata`
// y `refresh-prices` (3.8). Sin JavaScript, como mucho 8 s y 2 MB, y hasta tres redirecciones, cada
// una revisada para no llegar a direcciones internas: por cómo está escrita (`allowedUrl`) y por a
// dónde lleva su nombre (`resolvesPublic`, QA H23). Y solo si el `robots.txt` de la web lo permite
// (QA H43). Con un User-Agent que dice
// quién es: nunca se hace pasar por un navegador ni intenta saltarse un bloqueo (ADR-007).

import { allowedUrl, type ResolveHost, resolvesPublic } from './metadata.ts'
import { robotsAllows } from './robots.ts'

const TIMEOUT_MS = 8000
// IKEA pone su `Product` pasado el primer mega de la página (2.1).
const MAX_BYTES = 2_000_000
const MAX_REDIRECTS = 3
export const USER_AGENT =
  'Mozilla/5.0 (compatible; OnMyMindBot/1.0; +https://onmymind.pages.dev/bot)'
const ROBOTS_TIMEOUT_MS = 4000
const ROBOTS_MAX_BYTES = 500_000
// Un `robots.txt` leído vale una hora: la función puede seguir viva entre llamadas.
const ROBOTS_TTL_MS = 60 * 60 * 1000

/** Una página leída, o un enlace que resultó ser una imagen. */
export type FetchedPage = { html: string; url: string; image?: undefined } | { image: string }

/**
 * Las IPs de un nombre con el DNS de Deno. Sin registros, `[]`; si el entorno no deja resolver
 * (sin permiso o sin la API), `null`: no se puede comprobar y no debe romper la lectura.
 */
export const resolveWithDeno: ResolveHost = async (host) => {
  if (typeof Deno.resolveDns !== 'function') return null
  const results = await Promise.allSettled([
    Deno.resolveDns(host, 'A'),
    Deno.resolveDns(host, 'AAAA'),
  ])
  const addresses = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
  if (addresses.length > 0) return addresses
  // Ninguna IP: que el nombre no exista (`NotFound`) se rechaza; otro fallo es del entorno.
  const notFound = results.every(
    (result) => result.status === 'rejected' && result.reason instanceof Deno.errors.NotFound,
  )
  return notFound || results.some((result) => result.status === 'fulfilled') ? [] : null
}

type Allow = (raw: string) => URL | null

/** Lo que dice el `robots.txt` de una web: sus reglas, que se puede todo o que no se puede nada. */
type Robots = { rules: string } | 'all' | 'none'

const robotsCache = new Map<string, { at: number; robots: Promise<Robots> }>()

/**
 * El `robots.txt` de la web de `url`, como manda el RFC 9309: si existe, sus reglas; si no existe
 * (4xx), todo permitido; si la web falla o no contesta (5xx, red), nada, hasta la próxima vez.
 */
function robotsOf(url: URL, allow: Allow, resolve: ResolveHost | null): Promise<Robots> {
  const now = Date.now()
  const cached = robotsCache.get(url.origin)
  if (cached && now - cached.at < ROBOTS_TTL_MS) return cached.robots
  const robots = readRobots(new URL('/robots.txt', url.origin), allow, resolve)
  robotsCache.set(url.origin, { at: now, robots })
  return robots
}

async function readRobots(start: URL, allow: Allow, resolve: ResolveHost | null): Promise<Robots> {
  try {
    const signal = AbortSignal.timeout(ROBOTS_TIMEOUT_MS)
    let url = start
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (resolve && !(await resolvesPublic(url.hostname, resolve))) return 'none'
      const response = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/plain' },
      })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        await response.body?.cancel()
        const next = location ? allow(new URL(location, url).href) : null
        if (!next) return 'none'
        url = next
        continue
      }
      if (response.status >= 400 && response.status < 500) {
        await response.body?.cancel()
        return 'all'
      }
      if (!response.ok) {
        await response.body?.cancel()
        return 'none'
      }
      return { rules: await readLimited(response, 'text/plain', ROBOTS_MAX_BYTES) }
    }
    return 'none'
  } catch {
    return 'none'
  }
}

/** Si el `robots.txt` de su web deja a OnMyMindBot leer `url`. */
async function robotsLetRead(url: URL, allow: Allow, resolve: ResolveHost | null) {
  const robots = await robotsOf(url, allow, resolve)
  if (robots === 'all') return true
  if (robots === 'none') return false
  return robotsAllows(robots.rules, url.pathname + url.search)
}

/**
 * La página en HTML, siguiendo como mucho tres redirecciones; si la URL es una imagen, su dirección;
 * `null` si no es ninguna de las dos o la web no deja pasar (un 403, la comprobación de robots…).
 * `allow` revisa cada dirección y `resolve`, a dónde lleva su nombre; solo las pruebas en local los
 * cambian (`resolve` a `null`), para una tienda falsa en el Mac.
 */
export async function fetchPage(
  start: URL,
  allow: Allow = allowedUrl,
  resolve: ResolveHost | null = resolveWithDeno,
): Promise<FetchedPage | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // También tras cada redirección: la nueva dirección puede llevar a otro sitio.
    if (resolve && !(await resolvesPublic(url.hostname, resolve))) return null
    // Si la web no lo permite, como un 403: no se lee (QA H43).
    if (!(await robotsLetRead(url, allow, resolve))) return null
    const response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      await response.body?.cancel()
      const next = location ? allow(new URL(location, url).href) : null
      if (!next) return null
      url = next
      continue
    }
    const type = response.headers.get('content-type') ?? ''
    if (response.ok && /^image\/(jpeg|png|webp|gif|avif)/i.test(type)) {
      await response.body?.cancel()
      return { image: url.href }
    }
    if (!response.ok || !/html/i.test(type)) {
      await response.body?.cancel()
      return null
    }
    return { html: await readLimited(response, type), url: url.href }
  }
  return null
}

/**
 * Lee hasta 2 MB, en la codificación que diga la cabecera (o UTF-8). Sigue tras el `<head>`: el
 * JSON-LD del producto, con su precio, suele ir en el cuerpo (2.1).
 */
async function readLimited(
  response: Response,
  type: string,
  maxBytes = MAX_BYTES,
): Promise<string> {
  const charset = /charset=([^;]+)/i.exec(type)?.[1]?.trim() ?? 'utf-8'
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(charset)
  } catch {
    decoder = new TextDecoder('utf-8')
  }
  const reader = response.body?.getReader()
  if (!reader) return ''
  let html = ''
  let bytes = 0
  while (bytes < maxBytes) {
    const { done, value } = await reader.read()
    if (done) break
    bytes += value.byteLength
    html += decoder.decode(value, { stream: true })
  }
  await reader.cancel()
  return html + decoder.decode()
}

/** La foto de un producto: como mucho 5 MB y solo formatos de imagen que pinta el navegador. */
const IMAGE_MAX_BYTES = 5_000_000
const IMAGE_TYPE = /^image\/(jpeg|png|webp|gif|avif)/i

/**
 * La foto de la página de un enlace, para copiarla a Storage (QA H39): así quien mira la compra no
 * le manda su IP a la tienda. Con las mismas protecciones que una página: direcciones internas (por
 * el nombre y por el DNS), `robots.txt`, tres redirecciones y 8 s. `null` si no es una imagen, si
 * pesa demasiado o si la web no deja.
 */
export async function fetchImage(
  start: URL,
  allow: Allow = allowedUrl,
  resolve: ResolveHost | null = resolveWithDeno,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string } | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (resolve && !(await resolvesPublic(url.hostname, resolve))) return null
    if (!(await robotsLetRead(url, allow, resolve))) return null
    const response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/webp,image/jpeg,image/png,image/*;q=0.8',
      },
    })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      await response.body?.cancel()
      const next = location ? allow(new URL(location, url).href) : null
      if (!next) return null
      url = next
      continue
    }
    const type = response.headers.get('content-type') ?? ''
    const length = Number(response.headers.get('content-length') ?? '0')
    if (!response.ok || !IMAGE_TYPE.test(type) || length > IMAGE_MAX_BYTES) {
      await response.body?.cancel()
      return null
    }
    const bytes = await readBytes(response, IMAGE_MAX_BYTES)
    return bytes ? { bytes, type: type.split(';')[0]?.trim() ?? type } : null
  }
  return null
}

/** Todos los bytes, o `null` si pasan de `max`. */
async function readBytes(response: Response, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = response.body?.getReader()
  if (!reader) return null
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}
