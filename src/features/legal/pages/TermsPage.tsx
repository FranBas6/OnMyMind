import { Link } from '@tanstack/react-router'

import { LegalLayout } from '../components/LegalLayout'
import { LEGAL, LEGAL_PAGES } from '../legal'

/** Términos de uso (QA H38; también las condiciones de la DSA, art. 14). */
export function TermsPage() {
  return (
    <LegalLayout title="Términos de uso">
      <p>
        Estos términos son el acuerdo entre tú y {LEGAL.owner}, titular de OnMyMind, para usar la
        app. Al crear la cuenta los aceptas.
      </p>

      <h2>El servicio</h2>
      <p>
        OnMyMind es <strong>gratis</strong> y no lleva publicidad. Es un proyecto personal que se
        ofrece tal cual: se cuida para que funcione bien, pero no se garantiza que esté siempre
        disponible ni libre de errores, y puede cambiar o dejar de ofrecerse. Si fuera a cerrarse,
        se avisaría con tiempo para que puedas exportar tus datos.
      </p>

      <h2>Tu cuenta</h2>
      <ul>
        <li>Necesitas {LEGAL.minimumAge} años o más para crearla.</li>
        <li>
          Cuida tu contraseña y tu clave privada. La clave privada no se puede recuperar: si la
          olvidas, lo que protegiste con ella se pierde.
        </li>
        <li>Puedes borrar tu cuenta cuando quieras desde Perfil.</li>
      </ul>

      <h2>Lo que apuntas es tuyo</h2>
      <p>
        Lo que escribes y subes sigue siendo tuyo. Solo se usa para que la app funcione: guardarlo,
        enseñártelo, sincronizarlo y mostrarlo a las personas con las que compartes una lista.
      </p>

      <h2>Uso aceptable</h2>
      <p>No uses OnMyMind para:</p>
      <ul>
        <li>guardar o compartir contenido ilícito, o que vulnere derechos de otras personas;</li>
        <li>acosar, engañar o suplantar a nadie, también con el nombre de tu perfil;</li>
        <li>
          intentar entrar en cuentas o datos ajenos, saturar el servicio o usarlo de forma
          automatizada fuera de la app.
        </li>
      </ul>
      <p>
        Si no se cumplen estas normas, se puede retirar el contenido o suspender la cuenta. Se te
        avisará por email con el motivo, y podrás responder a ese mismo email si no estás de
        acuerdo.
      </p>

      <h2>Listas compartidas</h2>
      <p>
        Quien entra en una lista con tu enlace puede añadir, completar, editar, borrar y ordenar lo
        de dentro. Comparte el enlace solo con quien quieras. Si ves algo ilícito en una lista
        compartida contigo, escribe a <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
      </p>

      <h2>Precios de tiendas</h2>
      <p>
        Los precios que la app lee de las tiendas son orientativos: el que vale es el de la tienda
        en el momento de comprar.
      </p>

      <h2>Responsabilidad</h2>
      <p>
        OnMyMind te ayuda a recordar, pero no sustituye tu propio cuidado: un aviso puede no llegar
        (por ejemplo, si el aparato no tiene conexión) y un pago apuntado como «se cobra solo» no lo
        cobra la app. En lo que la ley permita, el titular no responde de los daños que se deriven
        de ello.
      </p>

      <h2>Cambios y ley aplicable</h2>
      <p>
        Si estos términos cambian en algo importante, lo verás en la app antes de que se apliquen.
        Se rigen por la ley española. Cómo se tratan tus datos está en la{' '}
        <Link to={LEGAL_PAGES.privacy.to}>Política de privacidad</Link>.
      </p>
    </LegalLayout>
  )
}
