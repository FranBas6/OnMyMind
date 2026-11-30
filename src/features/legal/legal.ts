/**
 * Datos de las páginas legales (QA H38, lote 1; datos de Fran, 2026-11-30). OnMyMind es gratis y
 * sin ánimo de lucro: el titular es una persona física y se identifica con su nombre y un email.
 * Si algún día cobra o lleva anuncios, la LSSI pide además NIF y dirección en el aviso legal.
 */
export const LEGAL = {
  owner: 'Francisco José Bas Guil',
  email: 'franbasguil@gmail.com',
  /** Dónde está la base de datos (Supabase, `eu-west-1`). */
  dataRegion: 'la Unión Europea (Irlanda)',
  minimumAge: 14,
  updated: '30 de noviembre de 2026',
} as const

export const LEGAL_PAGES = {
  notice: { to: '/legal/aviso', label: 'Aviso legal' },
  privacy: { to: '/legal/privacidad', label: 'Privacidad' },
  terms: { to: '/legal/terminos', label: 'Términos' },
} as const
