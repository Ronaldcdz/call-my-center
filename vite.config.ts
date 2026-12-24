import { fileURLToPath, URL } from 'node:url'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

/** The published headers, so the browser tests also run under the published security policy. */
const headers = Object.fromEntries(
  vercel.headers[0]!.headers.map(({ key, value }) => [
    key,
    value.replace(/https:\/\/\S+\.supabase\.co/, process.env.VITE_SUPABASE_URL ?? '$&'),
  ]),
)

export default defineConfig({
  preview: { headers },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    vue(),
    ui({
      colorMode: false,
      ui: {
        colors: { primary: 'plum', neutral: 'mauve' },
        toast: {
          slots: {
            root: 'on-dark rounded-xl bg-plum-900 py-1.5 pr-2 pl-4 ring-0 items-center',
            title: 'text-base font-medium text-white',
          },
        },
      },
    }),
    VitePWA({
      // The person decides when to change versions, so nothing they are writing is lost.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Call my center',
        short_name: 'Call my center',
        description: 'Lleva tus horas del call center y mira cuánto vas a cobrar en la quincena.',
        lang: 'es-DO',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#3b1d4a',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      // Needs the local Supabase: `bun run supabase`.
      {
        extends: true,
        test: { name: 'sync', include: ['tests/sync/**/*.test.ts'], testTimeout: 30_000 },
      },
    ],
  },
})
