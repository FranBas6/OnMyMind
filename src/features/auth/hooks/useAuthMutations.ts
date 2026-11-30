import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'

import { flushMutations, SIGN_OUT_MUTATION_KEY } from '@/lib/query/flushMutations'

import { hasPassword, signInWithPassword, signOut, signUp, updatePassword } from '../api'
import type { ChangePasswordValues } from '../schemas'

export function useSignIn() {
  return useMutation({ mutationFn: signInWithPassword })
}

export function useSignUp() {
  return useMutation({ mutationFn: signUp })
}

export function useChangePassword() {
  const queryClient = useQueryClient()
  return useMutation({
    // Sin contraseña de antes (código o Google), `current` llega vacía y no se comprueba.
    mutationFn: ({ password, current }: ChangePasswordValues) =>
      updatePassword(password, current || undefined),
    // Quien no tenía contraseña acaba de crear una: la próxima vez se le pide.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: HAS_PASSWORD_KEY }),
  })
}

const HAS_PASSWORD_KEY = ['auth', 'has-password'] as const

/** Si tu cuenta tiene contraseña, para pedir la actual al cambiarla (QA H44). */
export function useHasPassword(enabled: boolean) {
  return useQuery({ queryKey: HAS_PASSWORD_KEY, queryFn: hasPassword, enabled, staleTime: 0 })
}

/**
 * Cierra sesión, lleva a `/login` y vacía la caché de TanStack Query, para que quien entre
 * después en este navegador no vea ni un instante los datos de la cuenta anterior. Antes envía
 * lo que quede pendiente (diseño 09 Perfil: «se enviará antes de salir»), si hay red.
 */
export function useSignOut() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationKey: SIGN_OUT_MUTATION_KEY,
    mutationFn: async () => {
      await flushMutations(queryClient)
      await signOut()
    },
    onSuccess: async () => {
      await navigate({ to: '/login' })
      queryClient.clear()
    },
  })
}
