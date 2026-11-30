import { MAIN_CONTENT_ID } from './mainContent'

/**
 * «Saltar al contenido» (QA H31): lo primero que alcanza el tabulador. Invisible hasta que recibe
 * el foco; entonces aparece arriba a la izquierda y lleva al contenido sin atravesar la barra
 * lateral. Nivel 1 (06): una pastilla con los tokens de siempre.
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      // Mueve el foco sin dejar `#contenido` en la dirección (el router lo trataría como navegar).
      onClick={(event) => {
        const main = document.getElementById(MAIN_CONTENT_ID)
        if (!main) return
        event.preventDefault()
        main.focus()
      }}
      className="fixed top-3 left-3 z-[100] flex h-11 -translate-y-20 items-center rounded-xl border border-border bg-card px-4 text-[15px] font-semibold text-primary shadow-popover outline-none focus:translate-y-0 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      Saltar al contenido
    </a>
  )
}
