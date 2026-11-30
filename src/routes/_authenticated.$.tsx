import { createFileRoute, redirect } from '@tanstack/react-router'

import { NotFound } from '@/app/NotFound'

/**
 * Cualquier dirección privada que no existe (`/no-existe`, `/profile/no-existe`): la 404 propia,
 * dentro de la app (QA H33). `/lists`, sin lista, lleva a Inicio, donde están todas (QA H48).
 * Sin sesión, la guarda de `_authenticated` lleva antes al acceso.
 */
export const Route = createFileRoute('/_authenticated/$')({
  beforeLoad: ({ location }) => {
    if (location.pathname.replace(/\/+$/, '') === '/lists') {
      throw redirect({ to: '/', replace: true })
    }
  },
  component: NotFound,
})
