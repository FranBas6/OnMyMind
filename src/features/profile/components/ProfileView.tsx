import { Link } from '@tanstack/react-router'
import {
  Bell,
  CalendarDays,
  Download,
  Lock,
  Palette,
  Smartphone,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { PageHeader } from '@/components/layout/PageHeader'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { PrivateSection } from '@/features/private'
import { cn } from '@/lib/utils'
import { LegalLinks } from '@/features/legal'

import { useProfile } from '../hooks/useProfile'
import { AccountSection } from '../account/AccountSection'
import { AppSection } from '../settings/AppSection'
import { CalendarSection } from '../calendar/CalendarSection'
import { DataSection } from '../data/DataSection'
import { DefaultListSetting } from '../settings/DefaultListSetting'
import { ExportDialog } from '../data/ExportDialog'
import { NotificationsSection } from '../settings/NotificationsSection'
import { ProfileHeader } from './ProfileHeader'
import { StatsRow } from './StatsRow'
import { ThemeSetting } from '../settings/ThemeSetting'

/**
 * Perfil (02 §Perfil, pantalla 14 y diseños 09, 10 y 18): tu nombre y email, las cifras,
 * Apariencia, Captura, Privado (la clave privada, 5.6, diseño 26), Avisos (2.6), Calendario (3.7),
 * App (versión e instalar), Datos (exportar, 2.8) y Cuenta (borrarla, 2.8). En escritorio, a dos
 * columnas equilibradas y con la nota de que los ajustes viajan con la cuenta.
 */
export function ProfileView() {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const profile = useProfile()
  const [exporting, setExporting] = useState(false)
  const openExport = () => {
    setExporting(true)
  }

  const appearance = (
    <Section title="Apariencia" icon={Palette}>
      <ThemeSetting />
      {isDesktop && (
        <p className="px-1 pt-2 text-[13px] leading-[1.4] text-subtle-foreground">
          Se guarda en tu cuenta: igual en todos tus aparatos.
        </p>
      )}
    </Section>
  )
  const capture = (
    <Section title="Captura" icon={Zap}>
      <DefaultListSetting isDesktop={isDesktop} />
    </Section>
  )
  const privateSection = (
    <Section title="Privado" icon={Lock}>
      <PrivateSection />
    </Section>
  )
  const notifications = (
    <Section title="Avisos" icon={Bell}>
      <NotificationsSection isDesktop={isDesktop} />
    </Section>
  )
  const calendar = (
    <Section title="Calendario" icon={CalendarDays}>
      <CalendarSection isDesktop={isDesktop} />
    </Section>
  )
  const app = (
    <Section title="App" icon={Smartphone}>
      <AppSection />
      {/* TEMPORAL (plan 09, paso 1): se quita al acabar la prueba de audio. */}
      <Link
        to="/profile/prueba-audio"
        className="inline-flex min-h-8 items-center self-start rounded-lg px-1 py-1.5 text-[13px] font-semibold text-primary outline-none hover:text-primary-hover focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        Prueba de audio (temporal)
      </Link>
    </Section>
  )
  const data = (
    <Section title="Datos" icon={Download}>
      <DataSection onExport={openExport} />
    </Section>
  )
  const account = (
    <Section title="Cuenta" icon={UserRound}>
      <AccountSection isDesktop={isDesktop} onExport={openExport} />
    </Section>
  )

  return (
    <div className="flex flex-col gap-[22px] md:gap-6">
      <PageHeader title="Perfil" />

      {profile.isError && (
        <p role="alert" className="px-1 text-[15px] text-muted-foreground">
          No hemos podido cargar tu perfil. Prueba otra vez en un momento.
        </p>
      )}
      {profile.data && (
        <ProfileHeader
          name={profile.data.displayName}
          email={profile.email}
          isDesktop={isDesktop}
        />
      )}
      <StatsRow />

      {isDesktop ? (
        /*
         * Escritorio: dos columnas que miden más o menos lo mismo (Fran, 2026-11-30; antes iban por
         * filas y Privado, Avisos y Calendario se apilaban a la izquierda con App sola a la
         * derecha). Cada columna va de arriba abajo, sin alinearse con la otra.
         */
        <div className="grid grid-cols-2 items-start gap-6">
          <div className="flex flex-col gap-6">
            {appearance}
            {privateSection}
            {calendar}
            {app}
            {data}
          </div>
          <div className="flex flex-col gap-6">
            {capture}
            {notifications}
            {account}
          </div>
        </div>
      ) : (
        // Móvil: una columna, en el orden de los diseños 09, 18, 21 y 26.
        <div className="flex flex-col gap-[22px]">
          {appearance}
          {capture}
          {privateSection}
          {notifications}
          {calendar}
          {app}
          {data}
          {account}
        </div>
      )}
      {/* Aviso legal, privacidad y términos (QA H10). */}
      <LegalLinks className="mt-2" />
      <ExportDialog open={exporting} onOpenChange={setExporting} isDesktop={isDesktop} />
    </div>
  )
}

/**
 * Una sección de Perfil (Fran, 2026-11-30): una tarjeta con el fondo de la barra lateral, borde
 * suave y su título dentro con un icono, para que cada grupo se distinga a simple vista; las cajas
 * blancas de dentro destacan sobre ese fondo. Antes eran un título gris pequeño encima de cajas
 * iguales y todo se mezclaba.
 */
function Section({
  title,
  icon: Icon,
  className,
  children,
}: {
  title: string
  icon: LucideIcon
  className?: string
  children: ReactNode
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        'min-w-0 rounded-[24px] border border-border-soft bg-secondary p-3.5 md:p-4',
        className,
      )}
    >
      <h2 className="flex items-center gap-2 px-1 pb-3 font-display text-[15px] font-bold text-foreground">
        <span className="grid size-7 place-items-center rounded-[9px] bg-brand-tint text-primary">
          <Icon aria-hidden className="size-4" strokeWidth={2.2} />
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}
