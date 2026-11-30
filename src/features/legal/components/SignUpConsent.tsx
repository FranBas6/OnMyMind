import { Link } from '@tanstack/react-router'

import { LEGAL, LEGAL_PAGES } from '../legal'

/**
 * Bajo «Crear cuenta» y «Continuar con Google» al registrarse (QA H02 y H40): crear la cuenta es
 * aceptar los términos y la privacidad y confirmar la edad mínima (14 años en España, LOPDGDD
 * art. 7). Sin casilla: el botón ya es la aceptación, y la línea va pegada a él, visible antes de
 * pulsarlo.
 */
export function SignUpConsent() {
  return (
    <p className="text-center text-[13px] leading-normal text-muted-foreground">
      Al crear la cuenta confirmas que tienes {LEGAL.minimumAge} años o más y aceptas los{' '}
      <Link to={LEGAL_PAGES.terms.to} className="font-semibold text-primary hover:underline">
        Términos
      </Link>{' '}
      y la{' '}
      <Link to={LEGAL_PAGES.privacy.to} className="font-semibold text-primary hover:underline">
        Política de privacidad
      </Link>
      .
    </p>
  )
}
