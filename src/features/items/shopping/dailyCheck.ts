/**
 * Amazon no se repasa cada mañana (QA H43, decisión de Fran, 2026-11-30): sus términos prohíben
 * leer la tienda con robots, así que solo se lee cuando alguien pega o actualiza su enlace, como
 * la vista previa de un chat. Igual que `public.is_amazon_url` en la base, que es quien manda.
 */
const AMAZON =
  /^https?:\/\/([a-z0-9-]+\.)*(amazon\.[a-z]{2,3}(\.[a-z]{2})?|amzn\.(to|eu|com)|a\.co)(:\d+)?(\/|$)/i

/** Si el precio de esa dirección puede mirarse solo cada mañana. */
export function checkedEachMorning(url: string | null | undefined): boolean {
  return !url || !AMAZON.test(url)
}
