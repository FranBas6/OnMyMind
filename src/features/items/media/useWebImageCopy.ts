import { useEffect } from 'react'

import { useOnline } from '@/hooks/useOnline'

import { useUpdateItem } from '../hooks/useItemMutations'
import type { Item } from '../types'
import { copyWebImage } from './webImage'

/** Las que se están copiando, y las que no se pueden copiar (en esta sesión): «id@url». */
const copying = new Set<string>()
const impossible = new Set<string>()

/** Dos a la vez como mucho: una lista con muchas fotos de antes no lanza veinte de golpe. */
const AT_ONCE = 2
let running = 0
const waiting: (() => Promise<void>)[] = []

function enqueue(task: () => Promise<void>) {
  waiting.push(task)
  pump()
}

function pump() {
  while (running < AT_ONCE && waiting.length > 0) {
    const task = waiting.shift()
    if (!task) return
    running += 1
    void task().finally(() => {
      running -= 1
      pump()
    })
  }
}

/** Para los tests: olvida lo que se estaba copiando y lo que no se pudo. */
export function forgetWebImageCopies(): void {
  copying.clear()
  impossible.clear()
}

/** Si la foto de la web de una cosa aún no está copiada. */
export function needsWebImageCopy(item: Pick<Item, 'imageUrl' | 'webImagePath'>): boolean {
  return item.imageUrl !== null && !item.webImagePath
}

/**
 * Copia a Storage la foto de la web de las cosas de una pantalla que aún no la tienen (QA H39): la
 * primera vez que se ven, por quien las vea (en una lista compartida, cualquiera). Sirve para lo
 * nuevo y para lo de antes. Sin red espera; si falla, se intenta la próxima vez; si la foto no se
 * puede copiar (ya no existe, la web no deja), no se insiste en esta sesión.
 */
export function useWebImageCopies(items: readonly Item[] | undefined): void {
  const online = useOnline()
  const { mutate } = useUpdateItem()
  const pending = (items ?? []).filter(needsWebImageCopy)
  const signature = pending.map((item) => `${item.id}@${item.imageUrl ?? ''}`).join('|')

  useEffect(() => {
    if (!online) return
    for (const item of pending) {
      const imageUrl = item.imageUrl
      if (!imageUrl) continue
      const key = `${item.id}@${imageUrl}`
      if (copying.has(key) || impossible.has(key)) continue
      copying.add(key)
      enqueue(() =>
        copyWebImage(item.id, imageUrl)
          .then((path) => {
            if (path) mutate({ item, patch: { webImagePath: path } })
            else impossible.add(key)
          })
          .catch(() => undefined)
          .finally(() => copying.delete(key)),
      )
    }
    // Lo que decide es qué cosas faltan por copiar (`signature`), no la lista en sí.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, online, mutate])
}
