import { format, isSameYear } from 'date-fns'

import { parseNaturalDate } from '@/lib/dates/naturalDate'

/**
 * La pregunta de la sugerencia de fecha (QA H03, diseño 31, S2): en una nota no se leen fechas (es
 * la bandeja), pero si lo escrito dice una, se pregunta si es una tarea: «¿Es para el sáb 21 nov a
 * las 10:00?». `null` si no dice ninguna. Las repeticiones («cada martes») no se sugieren: la
 * pregunta no sabría decirlas en una línea, y quien las escribe ya sabe lo que quiere.
 */
export function dateSuggestion(text: string, now: Date = new Date()): string | null {
  const parsed = parseNaturalDate(text, now)
  if (!parsed || parsed.repeat) return null
  const { date } = parsed
  const day = format(date, isSameYear(date, now) ? 'EEE d MMM' : 'EEE d MMM yyyy')
  return `¿Es para el ${day}${parsed.hasTime ? ` a las ${format(date, 'H:mm')}` : ''}?`
}
