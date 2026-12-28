import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { dayPay, openApp, openWithData, skipInstall } from './helpers'

const SCREENS = [
  '/',
  '/?dia=2026-12-18',
  '/?dia=2026-12-19',
  '/?dia=2026-12-09',
  '/agregar?tipo=break',
  '/agregar?tipo=extra',
  '/agregar?tipo=dispo',
  '/quincena',
  '/ajustes',
  '/privacidad',
]
const WIDTHS = [390, 768, 1280]

async function check(page: Page, name: string) {
  // Something half faded in has a color that nobody gets to read.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished.catch(() => undefined))),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    violations.map(
      ({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(' | ')}`,
    ),
    name,
  ).toEqual([])
}

const sideways = (page: Page) =>
  page.evaluate(() => {
    const wide = document.documentElement.clientWidth
    return [...document.querySelectorAll('#app *')]
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return (
          box.width > 0 &&
          !element.closest('svg, [aria-hidden=true]') &&
          (box.right > wide + 1 || box.left < -1)
        )
      })
      .map((element) => `${element.tagName} ${element.textContent?.trim().slice(0, 40)}`)
  })

test('nada se sale de la pantalla ni falla en accesibilidad', async ({ page }) => {
  test.setTimeout(120_000)
  await openWithData(page)
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)))
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of SCREENS) {
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      expect(await sideways(page), `${path} a ${width}`).toEqual([])
      if (width !== 768) await check(page, `${path} a ${width}`)
    }
  }
})

test('los primeros pasos y las preguntas también son accesibles', async ({ page }) => {
  test.setTimeout(60_000)
  await openApp(page)
  await expect(page.locator('main')).toBeVisible()
  await check(page, 'instalar')
  await skipInstall(page)
  await page.getByLabel('Hora normal').fill('240')
  await check(page, 'pago')
  await page.getByRole('button', { name: 'Seguir' }).click()
  await check(page, 'horario')
  expect(await sideways(page)).toEqual([])
  await page.getByRole('button', { name: 'Seguir' }).click()
  await check(page, 'fechas')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByRole('button', { name: 'Anotar mi turno' }).click()
  await expect(page.getByText('Turno anotado', { exact: true })).toBeVisible()
  await check(page, 'aviso')
  await page.goto('/ajustes')
  await page.getByLabel('Hora normal').fill('260')
  await check(page, 'cambio de tarifa')
  await page.getByRole('button', { name: 'Borrar todo de este equipo' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await check(page, 'pregunta')
})

test(
  'en la computadora se puede usar solo con el teclado',
  { tag: '@computer' },
  async ({ page }) => {
    await openWithData(page)
    await page.getByRole('button', { name: /^Jue\s*17 de diciembre, RD/ }).focus()
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByRole('button', { name: /^Mié\s*16 de diciembre, RD/ })).toBeFocused()
    await expect(dayPay(page)).toHaveText('RD$1,880')
    await page.getByRole('button', { name: 'Agregar a este día' }).focus()
    await page.keyboard.press('Enter')
    await page.getByLabel('Desde', { exact: true }).focus()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Agregar a este día' })).toBeVisible()
    await page.getByRole('button', { name: 'Agregar a este día' }).press('Enter')
    await page.getByLabel('Desde', { exact: true }).fill('16:00')
    await page.getByLabel('Hasta', { exact: true }).fill('16:20')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /Break.*4:00 a 4:20/ }).first()).toBeVisible()
    await expect(dayPay(page)).toHaveText('RD$1,880')
  },
)

test('la semana crece si hay horas fuera del turno', async ({ page }) => {
  await openWithData(page, '/agregar?tipo=extra')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('8 pm', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Hora extra.*6:00 a 8:00/ }).first()).toBeVisible()
})
