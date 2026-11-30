/**
 * Si en este navegador ya se entró alguna vez (QA H01). Sin sesión, `/` enseña la portada a quien
 * llega por primera vez y el acceso a quien vuelve (la sesión caducó, la PWA de siempre): a quien ya
 * tiene cuenta no hay que venderle la app. Va en `localStorage` y no caduca; si no hay
 * almacenamiento, cuenta como nuevo.
 */
const KEY = 'omm.signedInHere'

export function markSignedInHere(): void {
  try {
    window.localStorage.setItem(KEY, '1')
  } catch {
    // Sin almacenamiento: la próxima vez verá la portada, con «Ya tengo cuenta» a mano.
  }
}

export function hasSignedInHere(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
