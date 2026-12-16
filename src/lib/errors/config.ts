/**
 * La dirección del proyecto en Sentry (plan 08, paso 7). No es secreta: va en el código de la web.
 * Vacía, los avisos están apagados. La de las funciones, en `supabase/functions/_shared/report.ts`.
 */
export const SENTRY_DSN =
  'https://e8a888b808c2c1ab0fbfd95cf0bdecee@o4512611476832256.ingest.de.sentry.io/4512611478536272' as string

/** Solo se avisa desde la web publicada: lo que falle en local o en una previsualización, no. */
export const REPORT_HOST = 'onmymind.pages.dev'
