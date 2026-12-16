import {
  captureException,
  dedupeIntegration,
  httpContextIntegration,
  init,
  linkedErrorsIntegration,
} from '@sentry/browser'

import { cleanEvent } from './clean'
import { SENTRY_DSN } from './config'

/**
 * Sentry en el navegador. Solo lo importa `report.ts`, con `import()` y cuando algo falla: pesa, y
 * quien no tiene errores no lo descarga al entrar. Los nombres van uno a uno para que el build
 * descarte lo que no se usa (grabaciones, rendimiento…).
 */
init({
  dsn: SENTRY_DSN,
  environment: 'production',
  release: __APP_COMMIT__,
  // Sin las de serie: los errores los escucha `report.ts`, y no se quieren migas ni sesiones.
  defaultIntegrations: [dedupeIntegration(), linkedErrorsIntegration(), httpContextIntegration()],
  // Sin esto, Sentry apuntaría la IP desde la que llega el aviso.
  dataCollection: { userInfo: false, cookies: false },
  beforeSend: (event) => cleanEvent(event),
})

export function capture(error: Error, where: string, fingerprint?: string[]): void {
  captureException(error, {
    tags: { where },
    ...(fingerprint && { fingerprint }),
  })
}
