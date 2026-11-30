import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { markSignedInHere } from '@/features/auth/returning'
import * as listsApi from '@/features/lists/api'
import { fakeSession, renderRoute } from '@/test/render-route'

vi.mock('@/features/lists/api')

beforeEach(() => {
  window.localStorage.clear()
  vi.mocked(listsApi.fetchLists).mockResolvedValue([])
  vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
})

describe('Portada del invitado (QA H01)', () => {
  it('sin sesión y la primera vez, / enseña la portada', async () => {
    const { router } = renderRoute('/')

    expect(await screen.findByRole('heading', { name: 'Sácalo de la cabeza.' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/bienvenida')
    expect(
      screen.getByText('Es gratis. Solo necesitas un email o tu cuenta de Google.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacidad' })).toBeInTheDocument()
  })

  it('«Crear cuenta» lleva al acceso para crear la cuenta', async () => {
    const user = userEvent.setup()
    const { router } = renderRoute('/bienvenida')

    await user.click(await screen.findByRole('link', { name: 'Crear cuenta' }))

    expect(await screen.findByRole('button', { name: 'Crear cuenta' })).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ mode: 'signup' })
  })

  it('«Ya tengo cuenta» lleva a «Entrar»', async () => {
    const user = userEvent.setup()
    renderRoute('/bienvenida')

    await user.click(await screen.findByRole('link', { name: 'Ya tengo cuenta' }))

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('si en este navegador ya se entró, / sin sesión va al acceso', async () => {
    markSignedInHere()
    const { router } = renderRoute('/')

    expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('con sesión, /bienvenida lleva a Inicio y recuerda que aquí se entró', async () => {
    const { router } = renderRoute('/bienvenida', { session: fakeSession() })

    expect(await screen.findByRole('heading', { name: 'Mis listas' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    await waitFor(() => {
      expect(window.localStorage.getItem('omm.signedInHere')).toBe('1')
    })
  })
})
