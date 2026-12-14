// La clave secreta del proyecto, para las funciones que trabajan por encima de RLS (plan 08): las
// claves antiguas (`service_role`, un JWT) se retiran a principios de 2027. Supabase inyecta las
// nuevas en `SUPABASE_SECRET_KEYS`, un JSON por nombre (`{ "default": "sb_secret_…" }`); la antigua
// sigue en `SUPABASE_SERVICE_ROLE_KEY` mientras no se desactive. Se usa la nueva si está.

/** La clave secreta: la nueva (`default`) o, si no la hay, la antigua. */
export function secretKey(
  env: (name: string) => string | undefined = (name) => Deno.env.get(name),
): string {
  try {
    const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, unknown>
    const key = keys.default ?? Object.values(keys)[0]
    if (typeof key === 'string' && key !== '') return key
  } catch {
    // Sin el JSON o mal formado: la antigua.
  }
  return env('SUPABASE_SERVICE_ROLE_KEY') ?? ''
}
