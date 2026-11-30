import { createFileRoute, redirect } from '@tanstack/react-router'

import { GuestLanding } from '@/features/landing'

/**
 * La portada (QA H01): a donde lleva `/` sin sesión la primera vez en este navegador. Con sesión, no
 * pinta nada: a Inicio.
 */
export const Route = createFileRoute('/bienvenida')({
  beforeLoad: async ({ context }) => {
    if (await context.getSession()) throw redirect({ to: '/' })
  },
  component: GuestLanding,
})
