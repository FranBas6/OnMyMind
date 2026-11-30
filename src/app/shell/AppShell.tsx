import { useMatches } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'

import { Fab } from '@/components/controls/Fab'
import { OfflineBanner } from '@/components/feedback/OfflineBanner'
import { MAIN_CONTENT_ID } from '@/components/layout/mainContent'
import { SkipLink } from '@/components/layout/SkipLink'
import { useCapture } from '@/features/capture'
import { useLayoutMode } from '@/hooks/useLayoutMode'
import { cn } from '@/lib/utils'

import { BottomNav } from './BottomNav'
import {
  LayoutWidthsContext,
  SIDEBAR_WIDTH,
  useLayoutWidthsState,
} from '@/components/layout/layoutWidths'
import { ResizeHandle } from '@/components/layout/ResizeHandle'
import { CompactSidebar, Sidebar } from './Sidebar'
import { SidePanelContext } from '@/components/layout/sidePanel'

interface AppShellProps {
  children: ReactNode
}

/**
 * Estructura de las pantallas privadas. Móvil (< 768 px): una columna y barra inferior fija.
 * Escritorio: sidebar de 272 px, que se ensancha arrastrando su borde (Fran, 2026-11-16), y
 * contenido centrado a 760 px (880 px si la ruta declara `staticData: { wide: true }`, como Inicio).
 * Con `addBar`, el móvil deja sitio solo para la barra
 * (el detalle de lista pega su campo encima). Se pinta solo una de las dos
 * navegaciones para no duplicar enlaces en el DOM ni en el orden de tabulación. En escritorio hay
 * una tercera columna, vacía salvo cuando una pantalla abre ahí su panel lateral (`sidePanel.ts`).
 *
 * En el ancho intermedio (768–1099 px, QA H45) la barra lateral se pliega a iconos de 72 px y el
 * hueco del panel deja de ser una columna: se pone encima de la pantalla, pegado a la derecha, y
 * lo que se abre ahí (la ficha) lleva su propio fondo oscuro detrás (06 §Layout).
 */
export function AppShell({ children }: AppShellProps) {
  const mode = useLayoutMode()
  const wide = useMatches({ select: (matches) => matches.some((match) => match.staticData.wide) })
  const addBar = useMatches({
    select: (matches) => matches.some((match) => match.staticData.addBar),
  })
  const noFab = useMatches({
    select: (matches) => matches.some((match) => match.staticData.noFab),
  })
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  const capture = useCapture()
  const widths = useLayoutWidthsState()

  if (mode === 'compact') {
    return (
      <LayoutWidthsContext value={widths}>
        <SidePanelContext value={panel}>
          <SkipLink />
          <div className="grid min-h-dvh grid-cols-[72px_minmax(0,1fr)] bg-background text-foreground">
            <div className="sticky top-0 h-dvh">
              <CompactSidebar />
            </div>
            <main id={MAIN_CONTENT_ID} tabIndex={-1} className="min-w-0 px-8 py-8 outline-none">
              <div className={cn('mx-auto w-full', wide ? 'max-w-[880px]' : 'max-w-[760px]')}>
                {children}
              </div>
            </main>
          </div>
          <div ref={setPanel} data-overlay className="fixed top-0 right-0 z-40 h-dvh" />
        </SidePanelContext>
      </LayoutWidthsContext>
    )
  }

  if (mode === 'desktop') {
    return (
      <LayoutWidthsContext value={widths}>
        <SidePanelContext value={panel}>
          <SkipLink />
          <div
            className="grid min-h-dvh bg-background text-foreground"
            style={{ gridTemplateColumns: `${String(widths.sidebar)}px minmax(0,1fr) auto` }}
          >
            <div className="sticky top-0 h-dvh">
              <Sidebar />
              <ResizeHandle
                label="Ancho de la barra lateral"
                edge="end"
                value={widths.sidebar}
                min={SIDEBAR_WIDTH.min}
                max={widths.sidebarMax}
                onChange={widths.setSidebar}
                onReset={() => {
                  widths.setSidebar(SIDEBAR_WIDTH.initial)
                }}
              />
            </div>
            <main id={MAIN_CONTENT_ID} tabIndex={-1} className="min-w-0 px-12 py-9 outline-none">
              <div className={cn('mx-auto w-full', wide ? 'max-w-[880px]' : 'max-w-[760px]')}>
                {children}
              </div>
            </main>
            <div ref={setPanel} className="sticky top-0 h-dvh" />
          </div>
        </SidePanelContext>
      </LayoutWidthsContext>
    )
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SkipLink />
      {/*
        Abajo: barra de 56 px + indicador de inicio + aire para el FAB (1.10). Con campo de añadir,
        solo la barra: el campo va pegado encima (sticky) y la columna ocupa toda la altura.
      */}
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className={cn(
          'pt-[calc(env(safe-area-inset-top)+0.75rem)] pr-[max(env(safe-area-inset-right),1.25rem)] pl-[max(env(safe-area-inset-left),1.25rem)] outline-none',
          addBar
            ? 'flex min-h-dvh flex-col pb-[calc(env(safe-area-inset-bottom)+3.5rem)]'
            : 'pb-[calc(env(safe-area-inset-bottom)+7rem)]',
        )}
      >
        {/* Sin red, una banda encima de la cabecera de cada pantalla (diseño 10, I4). */}
        <OfflineBanner variant="page" />
        {children}
      </main>
      {/* En el detalle de lista el campo de añadir sustituye al + (06 §Layout); Buscar no lo lleva. */}
      {!addBar && !noFab && (
        <Fab
          onClick={() => {
            capture.open()
          }}
        />
      )}
      <BottomNav />
    </div>
  )
}
