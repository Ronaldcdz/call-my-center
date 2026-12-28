import { expect, test } from '@playwright/test'
import { copyFile, dayPay, NOW, openAdd, save, setTimes, skipInstall, total } from './helpers'

/** This one also runs against the published app: `APP_URL=https://… bunx playwright test`. */
test('sin internet se recarga, se anota un día y sigue ahí después', async ({ page, context }) => {
  await page.clock.setFixedTime(NOW)
  await page.goto('/')
  await skipInstall(page)
  await page.getByLabel('Archivo de la copia').setInputFiles(copyFile())
  await expect(total(page)).toHaveText('RD$18,860')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  // Everything is kept before the first visit ends, not only what was opened.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys()
        const kept = await Promise.all(
          names.map(async (name) => (await (await caches.open(name)).keys()).length),
        )
        return kept.reduce((all, count) => all + count, 0)
      }),
    )
    .toBeGreaterThan(15)

  await context.setOffline(true)
  await page.reload()
  await expect(total(page)).toHaveText('RD$18,860')

  // Screens that had not been opened yet also work.
  await page.goto('/quincena')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('5 al 18 de diciembre')
  await page.goto('/ajustes')
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible()

  await page.goto('/?dia=2026-12-18')
  await page.clock.setFixedTime(new Date('2026-12-18T19:00:00-04:00'))
  await page.reload()
  await page.getByRole('button', { name: 'Anotar mi turno' }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await openAdd(page)
  await setTimes(page, '11:30', '11:50')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await expect(page.getByRole('button', { name: /Break.*11:30 a 11:50/ }).first()).toBeVisible()

  await page.reload()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await expect(page.getByRole('button', { name: /Break.*11:30 a 11:50/ }).first()).toBeVisible()
  await expect(total(page)).toHaveText('RD$20,780')

  await context.setOffline(false)
  await page.reload()
  await expect(total(page)).toHaveText('RD$20,780')
})
