import { fetchLinkImage } from '../api'
import { uploadItemPhoto } from './photos'

/**
 * La copia en Storage de la foto de la web de una cosa (QA H39): se descarga por la función, se
 * reduce como las fotos propias (800 px y su miniatura) y se sube a `{tú}/{cosa}/{uuid}`. Devuelve
 * la ruta, que va a `items.web_image_path`, o `null` si la foto no se puede copiar (ya no existe,
 * no es una imagen, la web no deja).
 */
export async function copyWebImage(itemId: string, imageUrl: string): Promise<string | null> {
  const blob = await fetchLinkImage(imageUrl)
  if (!blob) return null
  try {
    return await uploadItemPhoto(itemId, blob)
  } catch (error) {
    // Una imagen que el navegador no sabe abrir («No se ha podido preparar la foto»): no se copia.
    if (
      error instanceof DOMException ||
      (error instanceof Error && error.message === 'No se ha podido preparar la foto')
    ) {
      return null
    }
    throw error
  }
}
