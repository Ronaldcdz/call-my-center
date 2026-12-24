import { expect, test } from '@playwright/test'
import { dayPay, openApp, skipInstall, total } from './helpers'

test('de cero al primer día anotado', async ({ page, isMobile }) => {
  await openApp(page)
  await expect(page).toHaveURL(/bienvenida/)
  if (isMobile) await expect(page.getByText('Agregar a inicio')).toBeVisible()
  await skipInstall(page)

  await page.getByRole('button', { name: 'Seguir' }).click()
  await expect(page.getByRole('alert')).toHaveText('Escribe cuánto te pagan la hora.')
  await page.getByLabel('Hora normal').fill('240.50')
  await expect(page.getByLabel('No agendado o feriado')).toHaveValue('481')
  await page.getByLabel('Hora normal').fill('240')
  await expect(page.getByText('Un día de 8 horas son RD$1,920.')).toBeVisible()
  await page.getByRole('button', { name: 'Seguir' }).click()

  await expect(page.getByRole('heading', { name: '¿Cuál es tu horario?' })).toBeFocused()
  await page.getByRole('button', { name: 'Seguir' }).click()

  await page.getByLabel('Cobras el').fill('2026-12-10')
  await page.getByLabel('Cobras el').blur()
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('alert')).toContainText('El cobro va después')
  await page.getByLabel('Cobras el').fill('2026-12-28')
  await page.getByLabel('Cobras el').blur()
  await page.getByRole('button', { name: 'Empezar' }).click()

  await expect(total(page)).toHaveText('RD$0')
  await expect(page.getByText('Cobras el 28 de diciembre', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Anotar mi turno' }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await expect(total(page)).toHaveText('RD$1,920')

  await page.reload()
  await expect(total(page)).toHaveText('RD$1,920')
  await page.goto('/bienvenida')
  await expect(total(page)).toBeVisible()
})

test('sin las fechas de cobro, las propone y lo dice', async ({ page }) => {
  await openApp(page)
  await skipInstall(page)
  await page.getByLabel('Hora normal').fill('240')
  await page.getByRole('button', { name: 'Seguir' }).click()
  await page.getByRole('button', { name: 'Seguir' }).click()
  await page.getByRole('button', { name: 'No tengo las fechas' }).click()
  await expect(page.getByText('Cobras el 28 de diciembre, por confirmar')).toBeVisible()
})

test('en los primeros pasos se puede volver sin perder lo escrito', async ({ page }) => {
  await openApp(page)
  await skipInstall(page)
  await page.getByLabel('Hora normal').fill('no sé')
  await expect(page.getByText('Escribe solo un número.')).toBeVisible()
  await page.getByLabel('Hora normal').fill('240')
  await page.getByRole('button', { name: 'Seguir' }).click()
  for (const day of ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'])
    await page.getByRole('button', { name: day, exact: true }).click()
  await page.getByRole('button', { name: 'Seguir' }).click()
  await expect(page.getByRole('alert')).toHaveText('Elige al menos un día.')
  await page.getByRole('button', { name: 'Volver' }).click()
  await expect(page.getByLabel('Hora normal')).toHaveValue('240')
})
