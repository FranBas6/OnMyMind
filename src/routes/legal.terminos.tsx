import { createFileRoute } from '@tanstack/react-router'

import { TermsPage } from '@/features/legal'

/** Términos de uso: pública, con o sin sesión (QA H38). */
export const Route = createFileRoute('/legal/terminos')({
  component: TermsPage,
})
