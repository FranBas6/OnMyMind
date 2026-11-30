import { Link } from '@tanstack/react-router'

import { LegalLayout } from '../components/LegalLayout'
import { LEGAL, LEGAL_PAGES } from '../legal'

/** Aviso legal (LSSI art. 10; QA H38). */
export function LegalNoticePage() {
  return (
    <LegalLayout title="Aviso legal">
      <p>
        OnMyMind es una aplicación web para apuntar tareas, compras, pagos, eventos y notas. Es un
        proyecto personal, <strong>gratuito y sin ánimo de lucro</strong>: no se cobra por usarla ni
        lleva publicidad.
      </p>

      <h2>Titular</h2>
      <ul>
        <li>
          <strong>Nombre:</strong> {LEGAL.owner}
        </li>
        <li>
          <strong>Email de contacto:</strong> <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        </li>
      </ul>

      <h2>Condiciones de uso</h2>
      <p>
        Usar OnMyMind supone aceptar los <Link to={LEGAL_PAGES.terms.to}>Términos</Link>. Cómo se
        tratan tus datos está en la <Link to={LEGAL_PAGES.privacy.to}>Política de privacidad</Link>.
      </p>

      <h2>Propiedad intelectual</h2>
      <p>
        El nombre, el logotipo y el diseño de OnMyMind son de su titular. Lo que escribes y subes a
        la app es tuyo.
      </p>

      <h2>Contenido ilícito</h2>
      <p>
        Si ves en una lista compartida contigo algo que crees que es ilícito, escríbenos a{' '}
        <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> con el enlace de la lista y qué ocurre.
        Este email es también el punto de contacto para las autoridades y para los usuarios
        (Reglamento de Servicios Digitales, arts. 11 y 12). Respondemos en español o en inglés.
      </p>
    </LegalLayout>
  )
}
