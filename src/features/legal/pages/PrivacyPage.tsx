import { Link } from '@tanstack/react-router'

import { LegalLayout } from '../components/LegalLayout'
import { LEGAL } from '../legal'

/**
 * Política de privacidad (RGPD arts. 13 y 14; QA H38 y H39). Cuenta lo que la app hace de verdad:
 * qué guarda, con qué proveedores, dónde y cómo ejercer los derechos desde la propia app.
 */
export function PrivacyPage() {
  return (
    <LegalLayout title="Política de privacidad">
      <p>
        Aquí se explica qué datos guarda OnMyMind, para qué y qué puedes hacer con ellos. Lo corto:
        tus datos solo sirven para que la app funcione. No se venden, no se usan para publicidad y
        no hay analítica ni rastreadores.
      </p>

      <h2>Responsable</h2>
      <p>
        {LEGAL.owner}. Contacto: <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
      </p>

      <h2>Qué datos se guardan</h2>
      <ul>
        <li>
          <strong>Tu cuenta:</strong> el email, la contraseña (cifrada, nadie puede leerla) y, si
          entras con Google, el nombre y la foto que da Google.
        </li>
        <li>
          <strong>Tu perfil y tus ajustes:</strong> el nombre que se ve, la zona horaria, el tema y
          las preferencias de la app.
        </li>
        <li>
          <strong>Lo que apuntas:</strong> listas, tareas, compras, pagos, eventos, notas, fotos,
          documentos, audios, enlaces, precios y avisos. El micrófono solo se usa mientras grabas
          una nota de voz.
        </li>
        <li>
          <strong>Las notas protegidas</strong> se cifran en tu aparato con tu clave privada antes
          de guardarse: nadie más puede leerlas, tampoco nosotros, y si pierdes la clave no se
          pueden recuperar.
        </li>
        <li>
          <strong>Para los avisos:</strong> si los activas, la dirección que da tu navegador para
          mandarte notificaciones.
        </li>
        <li>
          <strong>Para el calendario:</strong> si lo activas, un enlace secreto con el que tu app de
          calendario lee tus eventos.
        </li>
      </ul>

      <h2>Para qué y con qué base</h2>
      <p>
        Para darte el servicio que pides al crear la cuenta: guardar lo que apuntas, sincronizarlo
        entre tus aparatos, compartir las listas que tú compartas, mandarte los códigos de acceso y
        los avisos que actives. La base es la ejecución del acuerdo que aceptas al registrarte
        (RGPD, art. 6.1.b). No se toman decisiones automatizadas sobre ti.
      </p>

      <h2>Quién más los trata</h2>
      <p>
        Unos pocos proveedores, solo para que la app funcione. Supabase, Cloudflare, Resend y Sentry
        los tratan por encargo nuestro, con un contrato (acuerdo de tratamiento de datos) que les
        obliga a protegerlos y a usarlos solo para eso:
      </p>
      <ul>
        <li>
          <strong>Supabase</strong>: la base de datos, las cuentas y los archivos. Los datos están
          en {LEGAL.dataRegion}.
        </li>
        <li>
          <strong>Cloudflare</strong>: sirve la aplicación web; al entrar, comprueba que no eres un
          robot (Turnstile), con tu dirección IP y datos de tu navegador; y cuenta las visitas (Web
          Analytics), sin cookies y sin identificarte: qué páginas se abren, desde qué país y con
          qué navegador, en total.
        </li>
        <li>
          <strong>Resend</strong>: envía los emails con los códigos de acceso.
        </li>
        <li>
          <strong>Sentry</strong>: nos avisa cuando la app falla. Recibe el error, en qué pantalla
          pasó y qué navegador usas; nunca lo que escribes, tu nombre ni tu email. Los avisos se
          guardan en la Unión Europea (Alemania).
        </li>
        <li>
          <strong>Google</strong>: solo si eliges «Continuar con Google». Para eso Google trata tus
          datos por su cuenta, con su propia política de privacidad.
        </li>
        <li>
          <strong>Apple, Google o Mozilla</strong>: hacen llegar las notificaciones a tu aparato, si
          activas los avisos, con sus propias normas de privacidad.
        </li>
      </ul>
      <p>
        Algunos de estos proveedores son de Estados Unidos. Las transferencias se hacen con las
        garantías del RGPD (cláusulas contractuales tipo de la Comisión Europea o el Marco de
        Privacidad de Datos UE–EE. UU.).
      </p>
      <p>
        <strong>Enlaces y fotos de tiendas:</strong> cuando pegas un enlace, OnMyMind visita esa
        página para traer su título, su foto y su precio, y vuelve a mirar el precio cada día si lo
        sigues (salvo en Amazon). Cómo lo hace, en <Link to="/bot">Sobre OnMyMindBot</Link>. La foto
        de un producto se copia a OnMyMind la primera vez que se ve y desde entonces se enseña desde
        aquí, así que la tienda no sabe quién la mira. Solo al pegar el enlace se pide la vista
        previa a la tienda, como al abrir su página.
      </p>
      <p>
        <strong>Listas compartidas:</strong> lo que pones en una lista compartida lo ven las
        personas con las que la compartes, junto con tu nombre y tu inicial.
      </p>

      <h2>Cuánto tiempo</h2>
      <p>
        Mientras tengas la cuenta. Al borrarla se borra todo lo tuyo al momento: tus listas, lo que
        hay dentro, tus fotos, documentos y audios, tus avisos y tu perfil. Lo que añadiste en
        listas de otras personas se queda en esas listas, a nombre de su dueño.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes acceder a tus datos, corregirlos, borrarlos, llevártelos, limitar su uso u oponerte.
        Lo principal lo haces desde la propia app:
      </p>
      <ul>
        <li>
          <strong>Llevártelos:</strong> Perfil → «Exportar mis datos».
        </li>
        <li>
          <strong>Corregirlos:</strong> editando lo que quieras, o tu nombre en Perfil.
        </li>
        <li>
          <strong>Borrarlos:</strong> Perfil → «Borrar la cuenta».
        </li>
      </ul>
      <p>
        Para lo demás, escribe a <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
        Te contestaremos en un mes como mucho. Si crees que no se han respetado tus derechos, puedes
        reclamar ante la Agencia Española de Protección de Datos (
        <a href="https://www.aepd.es">aepd.es</a>).
      </p>

      <h2>Edad mínima</h2>
      <p>
        Para crear una cuenta hay que tener {LEGAL.minimumAge} años o más. Por debajo de esa edad
        hace falta el consentimiento de tus padres o tutores.
      </p>

      <h2>Lo que se guarda en tu aparato</h2>
      <p>
        OnMyMind no usa cookies. Guarda en tu navegador solo lo necesario para funcionar: tu sesión,
        el tema, una copia de tus datos para poder usar la app sin conexión y los cambios pendientes
        de enviar. Al cerrar sesión se borran la sesión y la copia. No hay cookies de terceros, ni
        de analítica, ni de publicidad, así que no hace falta aceptar nada: las visitas se cuentan
        sin cookies ni nada guardado en tu aparato.
      </p>

      <h2>Cambios</h2>
      <p>Si esta política cambia en algo importante, lo verás en la app antes de que se aplique.</p>
    </LegalLayout>
  )
}
