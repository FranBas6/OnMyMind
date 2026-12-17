import { createFileRoute } from '@tanstack/react-router'

import { VoiceTest } from '@/features/voice'

/** TEMPORAL (plan 09, paso 1): se quita al acabar la prueba en los aparatos. */
export const Route = createFileRoute('/_authenticated/profile_/prueba-audio')({
  staticData: { noFab: true },
  component: VoiceTest,
})
