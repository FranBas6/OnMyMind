/**
 * Descarga un archivo hecho en el navegador (exportar, 2.8): un enlace con `download` a un `Blob`.
 * En el iPhone, Safari pregunta si descargarlo y queda en Archivos › Descargas.
 */
export function downloadFile(name: string, content: string, type: string): void {
  downloadBlob(name, new Blob([content], { type }))
}

function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  // Safari necesita la URL viva un momento después del clic.
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 10_000)
}

/**
 * Guarda un archivo fuera de la app (los audios, plan 09): en el móvil, con la hoja de compartir del
 * sistema, que deja elegir dónde; donde no la hay, lo descarga.
 */
export async function saveBlob(name: string, blob: Blob): Promise<void> {
  const data = { files: [new File([blob], name, { type: blob.type })] }
  const touch = window.matchMedia('(pointer: coarse)').matches
  if (touch && typeof navigator.canShare === 'function' && navigator.canShare(data)) {
    try {
      await navigator.share(data)
      return
    } catch (error) {
      // Cerrar la hoja no es un fallo; lo demás (tardó en bajarse), se descarga.
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  downloadBlob(name, blob)
}
