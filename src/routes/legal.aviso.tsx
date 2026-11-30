import { createFileRoute } from '@tanstack/react-router'

import { LegalNoticePage } from '@/features/legal'

/** Aviso legal (LSSI): pública, con o sin sesión (QA H38). */
export const Route = createFileRoute('/legal/aviso')({
  component: LegalNoticePage,
})
