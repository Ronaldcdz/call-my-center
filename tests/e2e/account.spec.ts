import { expect, test, type Browser, type Page } from '@playwright/test'
import { createUser, localSupabase, userExists, type TestUser } from '../local-supabase'
import {
  dayPay,
  NOW,
  openAdd,
  openApp,
  openWithData,
  pickKind,
  save,
  setTimes,
  skipInstall,
  total,
} from './helpers'

const { url } = localSupabase()
const SESSION = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

// Requests that go through a service worker cannot be answered by the test in WebKit.
test.use({ serviceWorkers: 'block' })

const withGoogle = (page: Page) =>
  page.route('**/auth/v1/settings', (route) =>
    route.fulfill({ json: { external: { google: true } } }),
  )

/** Another device of the same person, already signed in. */
async function device(browser: Browser, user: TestUser) {
  const context = await browser.newContext({
    ...test.info().project.use,
    baseURL: 'http://localhost:4173',
    serviceWorkers: 'block',
  })
  const page = await context.newPage()
  await page.clock.setFixedTime(NOW)
  await signIn(page, user)
  return page
}

const signIn = (page: Page, { session }: TestUser) =>
  page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem('signed')) return
      sessionStorage.setItem('signed', 'yes')
      localStorage.setItem(key!, value!)
    },
    // The clock of the app is fixed in 2026: the session must not look expired.
    [SESSION, JSON.stringify({ ...session, expires_at: NOW.getTime() / 1000 + 3600 })],
  )

const synced = (page: Page) =>
  expect(page.getByTestId('sync').first()).toHaveText('Todo sincronizado.')

async function syncNow(page: Page) {
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await synced(page)
}

test('el botón de Google espera a que haya llave', async ({ page }) => {
  await openWithData(page, '/ajustes')
  const button = page.getByRole('button', { name: 'Entrar con Google' })
  await expect(button).toBeDisabled()
  await expect(page.getByText('Todavía no está disponible.')).toBeVisible()
})

test('entrar con Google en un equipo vacío trae todo lo de la cuenta', async ({
  page,
  browser,
}) => {
  const user = await createUser()
  const first = await device(browser, user)
  await openWithData(first)
  await syncNow(first)

  // Google itself is the only part played by the test: the app goes and comes back like for real.
  await withGoogle(page)
  let asked: URL | undefined
  await page.route('**/auth/v1/authorize?**', (route) => {
    asked = new URL(route.request().url())
    const back = `${asked.searchParams.get('redirect_to')}?code=from-google`
    return route.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${JSON.stringify(back)})</script>`,
    })
  })
  await page.route('**/auth/v1/token?grant_type=pkce', (route) => {
    expect(route.request().postDataJSON()).toMatchObject({ auth_code: 'from-google' })
    return route.fulfill({ json: { ...user.session, expires_at: NOW.getTime() / 1000 + 3600 } })
  })
  await openApp(page)
  await skipInstall(page)
  await page.getByRole('button', { name: 'Entrar con Google' }).click()
  await expect(total(page)).toHaveText('RD$18,860')
  expect(asked?.searchParams.get('provider')).toBe('google')
  await page.goto('/ajustes')
  await expect(page.getByText(user.email)).toBeVisible()
  await synced(page)
  await first.context().close()
})

test('volver de Google sin entrar lo explica', async ({ page }) => {
  await withGoogle(page)
  await openApp(page, '/ajustes?error=access_denied&error_description=cancelado')
  await skipInstall(page)
  await expect(page.getByText('No entraste con Google. Prueba otra vez.')).toBeVisible()
})

test('dos equipos terminan iguales, aunque uno estuvo sin internet el mismo día', async ({
  browser,
}) => {
  test.setTimeout(90_000)
  const user = await createUser()
  const phone = await device(browser, user)
  await openWithData(phone)
  await syncNow(phone)
  const computer = await device(browser, user)
  await computer.goto('/')
  await expect(total(computer)).toHaveText('RD$18,860')

  await computer.context().setOffline(true)
  await openAdd(computer)
  await pickKind(computer, 'Meeting')
  await setTimes(computer, '17:00', '17:30')
  await save(computer)
  await phone.goto('/')
  await openAdd(phone)
  await setTimes(phone, '16:00', '16:20')
  await save(phone)
  await expect(dayPay(phone)).toHaveText('RD$1,860')
  await syncNow(phone)

  await computer.context().setOffline(false)
  await syncNow(computer)
  await syncNow(phone)
  for (const page of [phone, computer]) {
    await page.goto('/')
    await expect(dayPay(page)).toHaveText('RD$1,860')
    await expect(page.getByRole('button', { name: /Meeting.*5:00 a 5:30/ }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /Break.*4:00 a 4:20/ }).first()).toBeVisible()
  }

  // What is deleted on one also goes away on the other.
  await computer
    .getByRole('button', { name: /Meeting.*5:00 a 5:30/ })
    .first()
    .click()
  await computer.getByRole('button', { name: 'Borrar', exact: true }).click()
  await syncNow(computer)
  await syncNow(phone)
  await phone.goto('/')
  await expect(dayPay(phone)).toHaveText('RD$1,860')
  await expect(phone.getByRole('button', { name: /Meeting.*5:00 a 5:30/ })).toHaveCount(0)
  await phone.context().close()
  await computer.context().close()
})

test('salir avisa si falta algo por subir, y quita los datos del equipo', async ({ browser }) => {
  test.setTimeout(60_000)
  const page = await device(browser, await createUser())
  await openWithData(page)
  await syncNow(page)
  await page.route('**/rest/v1/**', (route) => route.abort())
  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Sáb', exact: true }).click()
  await expect(page.getByTestId('sync').first()).toHaveText(
    'No se pudo sincronizar. Se intenta otra vez.',
    // Supabase tries by itself for some seconds before giving up.
    { timeout: 20_000 },
  )
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Hay 1 cambio sin subir')
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await page.unroute('**/rest/v1/**')
  await page.getByRole('button', { name: 'Sincronizar ahora' }).click()
  await synced(page)
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/bienvenida/)
  await page.context().close()
})

test('borrar la cuenta la quita del servidor y deja los datos aquí', async ({ browser }) => {
  const user = await createUser()
  const page = await device(browser, user)
  await openWithData(page)
  await syncNow(page)
  await page.getByRole('button', { name: 'Borrar mi cuenta' }).click()
  await page.getByRole('button', { name: 'Borrar cuenta', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Entrar con Google' })).toBeVisible()
  expect(await userExists(user.id)).toBe(false)
  await page.goto('/')
  await expect(total(page)).toHaveText('RD$18,860')
  await page.context().close()
})
