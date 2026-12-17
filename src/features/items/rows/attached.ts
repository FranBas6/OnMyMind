import type { Item } from '../types'

/** Si la fila lleva `FileMeta`. */
export const hasAttached = (item: Pick<Item, 'files' | 'audios'>) =>
  item.files.length > 0 || (item.audios?.length ?? 0) > 0
