/**
 * Las cuentas creadas desde aquí ven «Así funciona» (QA H04, decisión de Fran: solo las nuevas;
 * las de antes ya saben cómo va).
 */
const WELCOME_SINCE = Date.parse('2026-11-30T00:00:00Z')

/** Si a esta cuenta le toca la bienvenida: nueva y sin cerrarla. */
export function showsWelcome(createdAt: string | undefined, dismissed: boolean): boolean {
  if (dismissed || !createdAt) return false
  return Date.parse(createdAt) >= WELCOME_SINCE
}
