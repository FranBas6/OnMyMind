/**
 * Datos de las páginas legales (QA H38, lote 1; datos de Fran, 2026-11-30). OnMyMind es gratis y
 * sin ánimo de lucro: el titular es una persona física y se identifica con su nombre y un email.
 * Si algún día cobra o lleva anuncios, la LSSI pide además NIF y dirección en el aviso legal.
 */
export const LEGAL = {
  owner: 'Francisco José Bas Guil',
  /**
   * Contacto general: dudas, problemas, el bot, contenido ilícito (plan 08, paso 3). Una cuenta de
   * Gmail solo del proyecto, no el correo personal del titular. Con el dominio propio pasará a
   * `hola@onmymind.app`, reenviada aquí (como en YourFavs).
   */
  email: 'onmymind.app.contacto@gmail.com',
  /**
   * Para ejercer los derechos sobre los datos (acceso, borrado, oposición…), aparte del contacto
   * general para que no se pierdan entre lo demás: tienen un plazo legal de un mes. De momento la
   * misma cuenta; con el dominio, `privacidad@onmymind.app`.
   */
  privacyEmail: 'onmymind.app.contacto@gmail.com',
  /** Dónde está la base de datos (Supabase, `eu-west-1`). */
  dataRegion: 'la Unión Europea (Irlanda)',
  minimumAge: 14,
  updated: '14 de diciembre de 2026',
} as const

export const LEGAL_PAGES = {
  notice: { to: '/legal/aviso', label: 'Aviso legal' },
  privacy: { to: '/legal/privacidad', label: 'Privacidad' },
  terms: { to: '/legal/terminos', label: 'Términos' },
} as const
