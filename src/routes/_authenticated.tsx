import { createFileRoute, Outlet, redirect, useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'

import { InstallHint } from '@/components/feedback/InstallHint'
import { AppShell } from '@/app/shell/AppShell'
import { useSession } from '@/features/auth'
import { hasSignedInHere, markSignedInHere } from '@/features/auth/returning'
import { CaptureProvider } from '@/features/capture'
import { cleanupPhotosDaily } from '@/features/items'
import { ListActionsProvider } from '@/features/lists'
import { PrivateProvider } from '@/features/private'
import { ThemeSync } from '@/features/profile'
import { useLiveLists } from '@/features/sharing'

/**
 * Layout de todas las rutas privadas (el `_` hace que no añada segmento a la URL).
 * `beforeLoad` se ejecuta antes de pintar cualquier hija: sin sesión, redirige a `/login`
 * recordando a dónde ibas; con sesión, la pasa al contexto de las hijas.
 */
export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context, location }) => {
    const session = await context.getSession()
    if (!session) {
      // `/` la primera vez en este navegador: la portada (QA H01); si ya se entró aquí, el acceso.
      if (location.pathname === '/' && !hasSignedInHere()) throw redirect({ to: '/bienvenida' })
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    // Aquí ya se entró: sin sesión, `/` ya no enseñará la portada (QA H01).
    markSignedInHere()
    return { session }
  },
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const sessionState = useSession()
  const router = useRouter()

  // `beforeLoad` solo corre al navegar. Si la sesión termina con la pantalla abierta (salir en
  // otra pestaña, refresh token caducado), se vuelve a evaluar la guarda y te lleva a `/login`.
  useEffect(() => {
    if (sessionState.status === 'anonymous') void router.invalidate()
  }, [sessionState.status, router])

  // Una vez al día, las fotos que ya no usa nadie (2.8); no pinta nada, así que no es una consulta.
  useEffect(() => {
    if (sessionState.status === 'authenticated') cleanupPhotosDaily()
  }, [sessionState.status])

  // En directo (3.4): lo que hace otra persona en tus listas llega sin recargar.
  useLiveLists(
    sessionState.status === 'authenticated'
      ? { userId: sessionState.session.user.id, accessToken: sessionState.session.access_token }
      : undefined,
  )

  return (
    // La clave privada (5.6): desbloquear y sus hojas, desde cualquier pantalla. Por fuera de las
    // acciones de listas: ocultar una sin clave la crea antes (5.8).
    <PrivateProvider>
      <ListActionsProvider>
        {/* El tema viaja con la cuenta: se aplica al llegar el perfil (08 B.14). */}
        <ThemeSync />
        {/* En Safari del iPhone, la primera vez: cómo instalarla (diseño 10). */}
        <InstallHint />
        <CaptureProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </CaptureProvider>
      </ListActionsProvider>
    </PrivateProvider>
  )
}
