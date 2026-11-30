import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as itemsApi from '@/features/items/api'
import * as listsApi from '@/features/lists/api'
import type * as Search from '@/features/search'
import { fakeSession, renderRoute } from '@/test/render-route'

vi.mock('@/features/items/api')
vi.mock('@/features/lists/api')
vi.mock('@/features/search/api')

// Buscar se rompe al pintar mientras `broken` sea `true`.
let broken = true
vi.mock('@/features/search', async (importOriginal) => {
  const original = await importOriginal<typeof Search>()
  return {
    ...original,
    SearchView: (props: Parameters<typeof original.SearchView>[0]) => {
      if (broken) throw new Error('Buscar se rompió')
      return original.SearchView(props)
    },
  }
})

describe('una pantalla que falla al pintarse (QA H20)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listsApi.fetchLists).mockResolvedValue([])
    vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
    vi.mocked(itemsApi.fetchItems).mockResolvedValue([])
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    broken = true
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('dice «Algo ha fallado» en español, con la navegación a mano y «Reintentar»', async () => {
    const user = userEvent.setup()
    renderRoute('/search', { session: fakeSession() })

    await screen.findByText('Algo ha fallado')
    // El router vuelve a pintar la pantalla al llegar los datos: se espera a que se asiente.
    await waitFor(() => {
      expect(screen.getByText('Algo ha fallado')).toBeInTheDocument()
    })
    expect(
      screen.getByText('No se ha podido cargar esta pantalla. Inténtalo de nuevo en un momento.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Something went wrong/i)).not.toBeInTheDocument()
    // La barra sigue: se puede ir a otra parte.
    expect(screen.getAllByRole('link', { name: /Hoy/ }).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: 'Volver a Inicio' })).toHaveAttribute('href', '/')

    // Se arregla (otra vez la red, otro intento): «Reintentar» vuelve a pintar la pantalla.
    broken = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Buscar' })).toBeInTheDocument()
    expect(screen.queryByText('Algo ha fallado')).not.toBeInTheDocument()
  })
})
