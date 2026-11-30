import { LegalLayout } from '../components/LegalLayout'
import { LEGAL } from '../legal'

const USER_AGENT = 'Mozilla/5.0 (compatible; OnMyMindBot/1.0; +https://onmymind.pages.dev/bot)'

/**
 * «Sobre OnMyMindBot» (QA H43): a donde lleva el User-Agent con el que OnMyMind lee las páginas de
 * las tiendas. Para quien lleva una web: qué lee, cuándo, cómo se identifica y cómo pedir que no
 * la lea. Con un resumen en inglés, porque muchas tiendas no son españolas.
 */
export function BotPage() {
  return (
    <LegalLayout title="Sobre OnMyMindBot">
      <p>
        OnMyMindBot es el lector de páginas de OnMyMind, una app gratuita para apuntar tareas y la
        compra. Cuando alguien guarda el enlace de un producto, OnMyMindBot visita esa página una
        vez para traer su título, su foto y su precio.
      </p>

      <h2>Cuándo visita una página</h2>
      <ul>
        <li>
          <strong>Cuando alguien pega o actualiza un enlace</strong> en su lista: una visita a esa
          página, en ese momento.
        </li>
        <li>
          <strong>Una vez al día, por la mañana</strong> (entre las 9:00 y las 12:00, hora de
          Madrid), para ver si ha cambiado el precio de las compras que la gente sigue, con pausas
          entre una página y la siguiente. Si una página no da el precio tres mañanas seguidas, deja
          de mirarla. Las páginas de Amazon no se miran a diario.
        </li>
      </ul>

      <h2>Cómo lo hace</h2>
      <ul>
        <li>
          Se identifica siempre con este User-Agent: <code>{USER_AGENT}</code>
        </li>
        <li>
          Lee tu <code>robots.txt</code> y lo respeta (el nombre que busca es{' '}
          <code>OnMyMindBot</code>; si no lo nombras, sigue las reglas de <code>*</code>).
        </li>
        <li>
          Solo descarga la página del enlace, sin ejecutar JavaScript, sin iniciar sesión y sin
          seguir otros enlaces. Como mucho, 2 MB por página.
        </li>
        <li>
          No intenta saltarse ningún bloqueo: ante un 403 o una página de comprobación, se para.
        </li>
      </ul>

      <h2>Cómo pedir que no lea tu web</h2>
      <p>Añade esto a tu robots.txt. Se tiene en cuenta en menos de una hora:</p>
      <pre>
        <code>{'User-agent: OnMyMindBot\nDisallow: /'}</code>
      </pre>
      <p>
        O escríbenos a <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> y lo dejaremos de hacer.
      </p>

      <h2 lang="en">In English</h2>
      <p lang="en">
        OnMyMindBot fetches a product page once when a user of OnMyMind, a free to-do and shopping
        list app, saves or refreshes its link, to show its title, image and price. It also checks
        the price of followed products once a day in the morning (Europe/Madrid), except on Amazon.
        It always identifies itself, obeys <code>robots.txt</code> (token <code>OnMyMindBot</code>),
        runs no JavaScript and stops at a 403 or a challenge page. To opt out, add{' '}
        <code>User-agent: OnMyMindBot</code> / <code>Disallow: /</code> to your robots.txt, or write
        to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.
      </p>
    </LegalLayout>
  )
}
