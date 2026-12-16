/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
/// <reference types="vite-plugin-pwa/react" />

/** Cuándo se hizo esta versión de la app (ISO), inyectado por `vite.config.ts`. */
declare const __APP_BUILD_TIME__: string
/** El commit publicado, o `local` (plan 08, paso 7). */
declare const __APP_COMMIT__: string

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string | undefined
  readonly VITE_SUPABASE_ANON_KEY: string | undefined
  /** La clave de sitio de Turnstile (QA H16); sin ella, no hay captcha. */
  readonly VITE_TURNSTILE_SITE_KEY: string | undefined
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
