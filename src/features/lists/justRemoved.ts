/**
 * Las listas que acabas de quitar tú (archivar, borrar, salir u ocultar) desde la app. Su pantalla,
 * si la tenías abierta, se queda sin lista: con la marca, lleva a Inicio sin decir nada, donde sale
 * el aviso con «Deshacer». Sin ella (un enlace viejo, la lista de otra persona), la pantalla dice
 * «Esta lista no existe» (QA H34). La marca dura lo justo para ese salto.
 */
const REMOVED_MS = 10_000

const removed = new Map<string, ReturnType<typeof setTimeout>>()

export function markListRemoved(listId: string) {
  clearTimeout(removed.get(listId))
  removed.set(
    listId,
    setTimeout(() => {
      removed.delete(listId)
    }, REMOVED_MS),
  )
}

export function wasJustRemoved(listId: string): boolean {
  return removed.has(listId)
}
