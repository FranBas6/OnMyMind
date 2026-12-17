import type { ComponentProps } from 'react'

import { ItemControl } from '../rows/ItemControl'
import type { Item } from '../types'
import { RowPlayButton } from './RowAudio'
import { useItemAudios } from './useItemAudios'

/**
 * Lo primero de una fila: su control de siempre o, en una nota con audio, el botón de escucharla
 * (diseño 32, L1, L5 y L6). Para las filas de fuera de las listas: Buscar y «Apuntado hoy».
 */
export function ItemLead({ item, ...props }: ComponentProps<typeof ItemControl> & { item: Item }) {
  const [audio] = useItemAudios(item)
  if (item.kind === 'note' && !item.sealed && audio) {
    return <RowPlayButton shown={audio} title={item.title} />
  }
  return <ItemControl item={item} {...props} />
}
