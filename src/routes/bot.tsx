import { createFileRoute } from '@tanstack/react-router'

import { BotPage } from '@/features/legal'

/** «Sobre OnMyMindBot» (QA H43): pública, a donde apunta el User-Agent del lector de páginas. */
export const Route = createFileRoute('/bot')({
  component: BotPage,
})
