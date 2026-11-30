import { createFileRoute } from '@tanstack/react-router'

import { PrivacyPage } from '@/features/legal'

/** Política de privacidad (RGPD): pública, con o sin sesión (QA H38). */
export const Route = createFileRoute('/legal/privacidad')({
  component: PrivacyPage,
})
