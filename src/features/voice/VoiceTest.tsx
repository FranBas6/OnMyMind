import { Mic, Square } from 'lucide-react'
import { useRef, useState } from 'react'

import { BackLink } from '@/components/layout/PageHeader'
import { thisDevice } from '@/lib/device/device'

import { audioExtension, canRecord, formatDuration, supportedFormats } from './recorder'
import { useRecorder } from './useRecorder'

interface Take {
  id: number
  url: string
  file: File
  summary: string
}

const buttonClass =
  'h-11 rounded-[14px] border border-border bg-card px-4 text-[15px] font-semibold text-foreground outline-none hover:bg-fill focus-visible:ring-[3px] focus-visible:ring-ring/50'

/**
 * TEMPORAL (plan 09, paso 1): probar en aparatos de verdad que se graba y se oye, antes de diseñar
 * nada. No guarda nada: al salir, los audios desaparecen. Se quita al acabar la prueba, con su
 * enlace en Perfil.
 */
export function VoiceTest() {
  const [takes, setTakes] = useState<Take[]>([])
  const [log, setLog] = useState<string[]>([])
  const [opened, setOpened] = useState<{ url: string; name: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const nextId = useRef(1)
  const write = (text: string) => {
    setCopied(false)
    setLog((lines) => [...lines, `${new Date().toLocaleTimeString('es')} · ${text}`])
  }

  const recorder = useRecorder({
    onEvent: write,
    onDone: ({ blob, mime, durationMs }) => {
      const id = nextId.current++
      const name = `${thisDevice()}-${String(id)}.${audioExtension(mime)}`
      const seconds = durationMs / 1000
      const summary = `${formatDuration(durationMs)} · ${String(Math.round(blob.size / 1024))} KB · ${String(Math.round((blob.size * 8) / 1000 / seconds))} kb/s · ${mime}`
      write(`Grabación ${String(id)}: ${summary}`)
      setTakes((list) => [
        {
          id,
          url: URL.createObjectURL(blob),
          file: new File([blob], name, { type: mime.split(';')[0] ?? mime }),
          summary,
        },
        ...list,
      ])
    },
  })
  const recording = recorder.status === 'recording'

  const share = async (take: Take) => {
    const data = { files: [take.file] }
    try {
      // No todos los navegadores saben compartir archivos, ni todos los formatos.
      if (typeof navigator.canShare === 'function' && navigator.canShare(data)) {
        await navigator.share(data)
        return
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return
      write('No se ha podido compartir: se descarga')
    }
    const link = document.createElement('a')
    link.href = take.url
    link.download = take.file.name
    link.click()
  }

  const report = [
    `Aparato: ${navigator.userAgent}`,
    `Instalada: ${window.matchMedia('(display-mode: standalone)').matches ? 'sí' : 'no'}`,
    `Formatos: ${canRecord() ? supportedFormats().join(', ') || 'ninguno conocido' : 'no puede grabar'}`,
    ...log,
  ].join('\n')

  return (
    <div className="flex flex-col gap-5">
      <BackLink to="/profile" label="Perfil" />
      <div>
        <h1 className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.03em]">
          Prueba de audio
        </h1>
        <p className="mt-2 text-[15px] leading-normal text-muted-foreground">
          Temporal. Nada se guarda: al salir de aquí, los audios desaparecen.
        </p>
      </div>

      <button
        type="button"
        disabled={!canRecord() || recorder.status === 'asking' || recorder.status === 'stopping'}
        onClick={() => {
          if (recording) recorder.stop()
          else void recorder.start()
        }}
        className="flex h-16 items-center justify-center gap-3 rounded-[20px] bg-primary font-display text-lg font-bold text-primary-foreground outline-none hover:bg-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-60"
      >
        {recording ? (
          <Square aria-hidden className="size-5" />
        ) : (
          <Mic aria-hidden className="size-5" />
        )}
        {recording
          ? `Parar · ${formatDuration(recorder.elapsedMs)}`
          : recorder.status === 'asking'
            ? 'Abriendo el micrófono…'
            : 'Grabar'}
      </button>
      {!canRecord() && <p className="text-[15px]">Este navegador no puede grabar.</p>}
      {recorder.error && (
        <p role="alert" className="text-[15px] text-error">
          {recorder.error}
        </p>
      )}

      {takes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {takes.map((take) => (
            <li
              key={take.id}
              className="flex flex-col gap-3 rounded-2xl border border-border-soft bg-card p-4"
            >
              <p className="text-[13px] break-words text-muted-foreground">
                <b className="text-foreground">Grabación {take.id}</b> · {take.summary}
              </p>
              <audio
                controls
                src={take.url}
                className="w-full"
                onError={() => {
                  write(`La grabación ${String(take.id)} no suena aquí`)
                }}
              />
              <button
                type="button"
                onClick={() => {
                  void share(take)
                }}
                className={buttonClass}
              >
                Enviar a otro aparato
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Abrir uno de otro aparato</h2>
        <input
          type="file"
          aria-label="Elegir un audio de otro aparato"
          className="text-[15px]"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            setOpened({ url: URL.createObjectURL(file), name: file.name })
            write(`Abierto «${file.name}» (${file.type || 'sin tipo'})`)
          }}
        />
        {opened && (
          <audio
            key={opened.url}
            controls
            src={opened.url}
            className="w-full"
            onError={() => {
              write(`«${opened.name}» NO suena aquí`)
            }}
            onPlaying={() => {
              write(`«${opened.name}» suena aquí`)
            }}
          />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Informe</h2>
        <pre className="max-h-64 overflow-auto rounded-2xl bg-fill p-4 text-xs whitespace-pre-wrap select-text">
          {report}
        </pre>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(report).then(
              () => {
                setCopied(true)
              },
              () => undefined,
            )
          }}
          className={buttonClass}
        >
          {copied ? 'Copiado' : 'Copiar el informe'}
        </button>
      </section>
    </div>
  )
}
