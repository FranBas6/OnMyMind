/**
 * La dirección del proyecto en Sentry (plan 08, paso 7). No es secreta: va en el código de la web.
 * Vacía, los avisos están apagados. La de las funciones, en `supabase/functions/_shared/report.ts`.
 */
export const SENTRY_DSN =
  'https://72c39fd3367f711fedb7d8057523ce3d@o4512611429842944.ingest.de.sentry.io/4512611434233937' as string

/** Solo se avisa desde la web publicada: lo que falle en local o en una previsualización, no. */
export const REPORT_HOST = 'onmymind.pages.dev'
