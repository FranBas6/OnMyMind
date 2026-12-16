/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Cuándo se hizo esta versión: la app la enseña en Perfil («Versión del 28 sep»). La misma fecha
 * se publica en `/version.json`, fuera del precache, para saber de cuándo es la versión nueva
 * antes de actualizar («Publicada hoy · la tuya es del 28 sep»).
 */
const BUILD_TIME = new Date().toISOString()

/** El commit publicado (lo pone Cloudflare Pages): acompaña a los avisos de error de Sentry. */
const COMMIT = process.env.CF_PAGES_COMMIT_SHA ?? 'local'

/**
 * El `index.html` publicado sale sin comentarios (QA H51): explican cosas a quien mantiene el código
 * (la CSP, el Open Graph), no a quien mira la página. En el código fuente se quedan.
 */
function stripHtmlComments(): Plugin {
  return {
    name: 'omm-strip-html-comments',
    apply: 'build',
    transformIndexHtml: (html) => html.replace(/[ \t]*<!--[\s\S]*?-->\n?/g, ''),
  }
}

function versionFile(): Plugin {
  const body = JSON.stringify({ builtAt: BUILD_TIME })
  return {
    name: 'onmymind-version-file',
    // En `pnpm dev` también, para que «Buscar actualización» de Perfil se pueda probar en local.
    configureServer(server) {
      server.middlewares.use('/version.json', (_request, response) => {
        response.setHeader('Content-Type', 'application/json')
        response.end(body)
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: body,
      })
    },
  }
}

export default defineConfig({
  define: {
    __APP_BUILD_TIME__: JSON.stringify(BUILD_TIME),
    __APP_COMMIT__: JSON.stringify(COMMIT),
  },
  plugins: [
    versionFile(),
    stripHtmlComments(),
    // Debe ir antes que el plugin de React: genera src/app/routeTree.gen.ts a partir de src/routes.
    tanstackRouter({
      target: 'react',
      routesDirectory: './src/routes',
      generatedRouteTree: './src/app/routeTree.gen.ts',
      autoCodeSplitting: true,
      // También el `pendingComponent` va en el trozo de su pantalla (por defecto se queda en el
      // principal): el esqueleto de Inicio arrastraba toda la app hasta al acceso (QA H32).
      codeSplittingOptions: {
        defaultBehavior: [
          ['component'],
          ['pendingComponent'],
          ['errorComponent'],
          ['notFoundComponent'],
        ],
      },
    }),
    react(),
    tailwindcss(),
    VitePWA({
      // El service worker lo escribimos nosotros (`src/sw/sw.ts`, 2.6) para recibir los push; el
      // plugin lo compila y le inyecta la lista del precache. Hace lo que hacía el generado.
      strategies: 'injectManifest',
      srcDir: 'src/sw',
      filename: 'sw.ts',
      // `prompt`: una versión nueva espera a que le digas «Actualizar» (no recarga sola en mitad
      // de una captura). El registro lo hace la app con `useRegisterSW` (`src/app/pwa.tsx`).
      registerType: 'prompt',
      injectRegister: false,
      // Sin `includeAssets` ni los iconos del manifest por su cuenta: `globPatterns` (abajo) ya
      // precachea los logos que hacen falta (iconos del manifest, favicon, apple-touch-icon y los
      // SVG), y añadirlos también por aquí los repetía en el precache.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'OnMyMind',
        short_name: 'OnMyMind',
        description: 'Sácalo de la cabeza',
        lang: 'es',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#5A4BE6',
        background_color: '#FBFAF7',
        categories: ['productivity', 'lifestyle'],
        // Compartir a OnMyMind desde otra app (4.7): en Android, la app instalada sale en la hoja
        // de compartir y abre `/share`, que lo guarda en «En mente». iOS no lo tiene: allí va el
        // Atajo «Guardar en OnMyMind», que abre la misma ruta.
        share_target: {
          action: '/share',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          { src: '/logos/png/pwa-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/logos/png/pwa-icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/logos/png/pwa-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        // App shell completa + fuentes autoalojadas (woff2) para que funcione offline.
        // (El manifest lo añade el plugin por su cuenta.)
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Las variantes grandes del logo (wordmarks, 1024, marcas de 512) no hacen falta offline;
        // los iconos del manifest, el favicon y el apple-touch-icon sí (08 A.6).
        globIgnores: [
          'logos/png/onmymind-logo*.png',
          'logos/png/app-icon-1024.png',
          'logos/png/mark-*.png',
          // La imagen para compartir (QA H36) solo la leen WhatsApp y compañía.
          'og-image.png',
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // También la lógica pura de las edge functions (Deno), que se prueba igual que la app.
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'supabase/functions/**/*.test.ts'],
    css: false,
    // Valores ficticios: el cliente de Supabase lanza si faltan al importarse. Los tests no
    // hablan con Supabase (la sesión se inyecta en el contexto del router).
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      // Sin captcha: los tests no cargan Turnstile (el suyo propio lo activa a mano).
      VITE_TURNSTILE_SITE_KEY: '',
      // Las fechas de los tests son de reloj en Madrid (el cambio de hora, la repetición): igual
      // en cualquier máquina.
      TZ: 'Europe/Madrid',
    },
  },
})
