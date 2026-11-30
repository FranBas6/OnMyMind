import { onlineManager } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as listsApi from '@/features/lists/api'
import * as profileApi from '@/features/profile/api'
import { parseSettings } from '@/features/profile'
import { queryKeys } from '@/lib/query/queryKeys'
import { fakeSession, renderRoute, testProfile } from '@/test/render-route'

vi.mock('@/features/lists/api')
vi.mock('@/features/profile/api')

beforeEach(() => {
  onlineManager.setOnline(true)
  vi.mocked(listsApi.fetchLists).mockResolvedValue([])
  vi.mocked(listsApi.fetchArchivedLists).mockResolvedValue([])
  vi.mocked(listsApi.fetchRecentCaptures).mockResolvedValue([])
})

afterEach(() => {
  vi.restoreAllMocks()
})

function renderHome({ createdAt, dismissed = false }: { createdAt: string; dismissed?: boolean }) {
  const session = fakeSession()
  session.user.created_at = createdAt
  const profile = testProfile(session.user.id, {
    settings: parseSettings({ welcome_dismissed: dismissed }),
  })
  vi.mocked(profileApi.fetchProfile).mockResolvedValue(profile)
  // Como la base: lo guardado es lo que se lee después.
  vi.mocked(profileApi.updateSettings).mockImplementation(() => {
    vi.mocked(profileApi.fetchProfile).mockResolvedValue({
      ...profile,
      settings: { ...profile.settings, welcomeDismissed: true },
    })
    return Promise.resolve()
  })
  return renderRoute('/', {
    session,
    seed: (queryClient) => {
      queryClient.setQueryData(queryKeys.lists.all, [])
      queryClient.setQueryData(queryKeys.profile(), profile)
    },
  })
}

describe('Bienvenida en Inicio (QA H04)', () => {
  it('una cuenta nueva ve «Así funciona» y la X la cierra para siempre', async () => {
    const user = userEvent.setup()
    renderHome({ createdAt: '2026-12-01T10:00:00Z' })

    expect(await screen.findByRole('heading', { name: 'Así funciona' })).toBeInTheDocument()
    expect(screen.getByText('Toca el botón + y apunta algo en segundos.')).toBeInTheDocument()
    expect(screen.getByText('Si no eliges lista, cae en «En mente».')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cerrar' }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Así funciona' })).not.toBeInTheDocument()
    })
    await waitFor(() => {
      expect(profileApi.updateSettings).toHaveBeenCalledWith(expect.any(String), {
        welcomeDismissed: true,
      })
    })
  })

  it('cerrada, no vuelve', async () => {
    renderHome({ createdAt: '2026-12-01T10:00:00Z', dismissed: true })

    expect(await screen.findByRole('heading', { name: 'Mis listas' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Así funciona' })).not.toBeInTheDocument()
  })

  it('las cuentas de antes no la ven', async () => {
    renderHome({ createdAt: '2026-01-01T00:00:00Z' })

    expect(await screen.findByRole('heading', { name: 'Mis listas' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Así funciona' })).not.toBeInTheDocument()
  })
})
