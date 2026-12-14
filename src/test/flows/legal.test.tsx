import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { fakeSession, renderRoute } from '@/test/render-route'

describe('páginas legales (QA H38, H10, H02, H40)', () => {
  it.each([
    ['/legal/aviso', 'Aviso legal'],
    ['/legal/privacidad', 'Política de privacidad'],
    ['/legal/terminos', 'Términos de uso'],
  ])('%s se lee sin sesión, con el titular y las otras páginas al pie', async (path, title) => {
    const { router } = renderRoute(path, { session: null })

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(path)
    expect(screen.getAllByText(/onmymind\.app\.contacto@gmail\.com/).length).toBeGreaterThan(0)
    const legal = screen.getByRole('navigation', { name: 'Información legal' })
    expect(within(legal).getByRole('link', { name: 'Privacidad' })).toHaveAttribute(
      'href',
      '/legal/privacidad',
    )
  })

  it('«Sobre OnMyMindBot» se lee sin sesión: cómo excluirse y el contacto (QA H43)', async () => {
    renderRoute('/bot', { session: null })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sobre OnMyMindBot' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/User-agent: OnMyMindBot\s+Disallow: \//)).toBeInTheDocument()
    expect(
      screen.getAllByRole('link', { name: 'onmymind.app.contacto@gmail.com' }).length,
    ).toBeGreaterThan(0)
  })

  it('también con sesión, sin pasar por la 404 privada', async () => {
    renderRoute('/legal/privacidad', { session: fakeSession() })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de privacidad' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Esta página no existe')).not.toBeInTheDocument()
  })

  it('crear cuenta: la edad mínima y aceptar los Términos y la Privacidad, con sus enlaces', async () => {
    renderRoute('/login?mode=signup', { session: null })

    const consent = await screen.findByText(/Al crear la cuenta confirmas que tienes 14 años/)
    expect(within(consent).getByRole('link', { name: 'Términos' })).toHaveAttribute(
      'href',
      '/legal/terminos',
    )
    expect(within(consent).getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute(
      'href',
      '/legal/privacidad',
    )
  })

  it('entrar: el aviso legal, la privacidad y los términos al pie', async () => {
    renderRoute('/login', { session: null })
    const legal = await screen.findByRole('navigation', { name: 'Información legal' })
    expect(within(legal).getByRole('link', { name: 'Aviso legal' })).toBeInTheDocument()
    expect(within(legal).getByRole('link', { name: 'Términos' })).toBeInTheDocument()
    // Al entrar no se acepta nada nuevo: la línea es solo del registro.
    expect(screen.queryByText(/Al crear la cuenta confirmas/)).not.toBeInTheDocument()
  })
})
