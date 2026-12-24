import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'
import { localSupabase } from './tests/local-supabase'

const PORT = 4173
/** These follow the service worker, and Playwright only does that in Chromium. */
const ONLY_CHROMIUM = /(offline|update)\.spec\.ts/

/** Set to try what is published instead of a local build. */
const published = process.env.APP_URL

const local = published ? undefined : localSupabase()

/**
 * WebKit, the engine of Safari, only runs on Debian and Ubuntu. Anywhere else it is used from
 * Playwright's own Docker image, which has the same version as the package.
 */
const WEBKIT_PORT = 3939
const webkitInDocker =
  !published && process.platform === 'linux' && !existsSync('/etc/debian_version')
const connectOptions = webkitInDocker ? { wsEndpoint: `ws://127.0.0.1:${WEBKIT_PORT}/` } : undefined

const phone = { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }
const computer = { viewport: { width: 1280, height: 800 } }

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : 6,
  reporter: [['list']],
  use: {
    baseURL: published ?? `http://localhost:${PORT}`,
    locale: 'es-DO',
    timezoneId: 'America/Santo_Domingo',
    trace: 'retain-on-failure',
  },
  projects: published
    ? [{ name: 'published', testMatch: 'offline.spec.ts', use: { ...devices['Pixel 7'] } }]
    : [
        {
          name: 'phone',
          testIgnore: ONLY_CHROMIUM,
          grepInvert: /@computer/,
          use: { ...phone, connectOptions },
        },
        {
          name: 'computer',
          testIgnore: ONLY_CHROMIUM,
          use: { ...devices['Desktop Chrome'], ...computer },
        },
        { name: 'offline', testMatch: ONLY_CHROMIUM, use: { ...devices['Pixel 7'] } },
      ],
  webServer: local && [
    {
      // A build of its own, which talks to the Supabase on this machine.
      command: `bunx vite build --outDir dist-e2e --emptyOutDir --logLevel warn && bunx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      env: { VITE_SUPABASE_URL: local.url, VITE_SUPABASE_KEY: local.key },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    ...(webkitInDocker
      ? [
          {
            command: `exec docker run --rm --init --network host --ipc host --name call-my-center-webkit -v ${process.cwd()}/node_modules:/work/node_modules:ro -w /work mcr.microsoft.com/playwright:v1.65.1-noble node node_modules/@playwright/test/cli.js run-server --host 127.0.0.1 --port ${WEBKIT_PORT}`,
            port: WEBKIT_PORT,
            gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 10_000 },
          },
        ]
      : []),
  ],
})
