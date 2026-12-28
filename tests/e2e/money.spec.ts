import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { copyFile, dayPay, designData, openWithData, total } from './helpers'

test('la quincena, con su desglose y los descuentos de ley', async ({ page }) => {
  await openWithData(page, '/quincena')
  await expect(total(page)).toHaveText('RD$18,860')
  for (const text of [
    '62 h 35 min',
    '15,020',
    'Meetings de diciembre',
    '1, de 30 min',
    'Último: martes 15',
  ])
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible()

  await page.getByRole('switch', { name: /AFP/ }).click()
  await expect(page.getByTestId('deposit')).toHaveText('RD$17,581')
  await page.reload()
  await expect(page.getByTestId('deposit')).toBeVisible()
  await page.getByRole('switch', { name: /AFP/ }).click()
  await expect(page.getByTestId('deposit')).toHaveCount(0)

  await page.getByRole('link', { name: /Mar 8/ }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
})

test('cambiar de quincena', async ({ page }) => {
  await openWithData(page, '/quincena')
  await page.getByRole('button', { name: 'Quincena siguiente' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('19 de diciembre al 1 de enero')
  await expect(page.getByText('Cobras el 11 de enero, por confirmar').first()).toBeVisible()
  await page.getByRole('button', { name: 'Quincena anterior' }).click()
  await page.getByRole('button', { name: 'Quincena anterior' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '21 de noviembre al 4 de diciembre',
  )
  await expect(page.getByText('Todavía no has anotado días.')).toBeVisible()
})

test('un aumento vale desde su fecha, o para todo si estaba mal puesto', async ({ page }) => {
  await openWithData(page, '/ajustes')
  await page.getByLabel('Hora normal').fill('260')
  await expect(page.getByLabel('No agendado o feriado')).toHaveValue('520')
  await page.getByLabel('Día desde el que vale').fill('2026-12-17')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Desde el 17 de diciembre de 2026: RD$260 la hora')).toBeVisible()
  await page.goto('/?dia=2026-12-16')
  await expect(dayPay(page)).toHaveText('RD$1,880')
  await page.goto('/?dia=2026-12-17')
  await expect(dayPay(page)).toHaveText('RD$2,015')

  await page.goto('/ajustes')
  await page.getByRole('button', { name: 'Borrar el cambio del 17 de diciembre' }).click()
  await expect(page.getByLabel('Hora normal')).toHaveValue('240')
  await page.getByLabel('Hora normal').fill('250')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByLabel('Hora normal')).toHaveValue('240')
  await page.getByLabel('Hora normal').fill('260')
  await page.getByLabel(/Para todos los días/).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  // Leaving the page before it has saved would lose the change.
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0)
  await page.goto('/?dia=2026-12-16')
  await expect(dayPay(page)).toHaveText('RD$2,037')
})

test('tarifa y descuentos juntos se guardan los dos, y lo que se escribe no se borra solo', async ({
  page,
}) => {
  await openWithData(page, '/ajustes')
  await page.getByLabel('Hora normal').fill('260')
  // This one saves by itself, and refreshes the screen.
  await page.getByRole('button', { name: 'Sáb', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sáb', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByLabel('Hora normal')).toHaveValue('260')
  await page.getByLabel('Otros descuentos por cobro').fill('500')
  await page.getByLabel(/Para todos los días/).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByLabel('Hora normal')).toHaveValue('260')
  await expect(page.getByLabel('Otros descuentos por cobro')).toHaveValue('500')
})

test('otros descuentos, horario y días agendados', async ({ page }) => {
  await openWithData(page, '/ajustes')
  await page.getByLabel('Otros descuentos por cobro').fill('500')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.getByLabel('Entrada de noviembre a marzo').fill('10:00')
  await page.getByLabel('Entrada de noviembre a marzo').blur()
  await page.getByRole('button', { name: 'Sáb', exact: true }).click()
  await page.goto('/quincena')
  await page.getByRole('switch', { name: /AFP/ }).click()
  await expect(page.getByTestId('deposit')).toHaveText('RD$17,081')
  await page.goto('/?dia=2026-12-19')
  await expect(page.getByText(/10:00 a 6:00/).first()).toBeVisible()
  // The days already written down keep their hours.
  await page.goto('/?dia=2026-12-17')
  await expect(dayPay(page)).toHaveText('RD$1,860')
})

test('agregar, corregir y borrar fechas de cobro', async ({ page, isMobile }) => {
  await openWithData(page, '/ajustes')
  if (isMobile) await page.getByRole('button', { name: 'Agregar otra fecha' }).click()
  await expect(page.getByLabel('Desde', { exact: true })).toHaveValue('2026-12-19')
  await page.getByLabel('Desde', { exact: true }).fill('2026-12-18')
  await page.getByLabel('Desde', { exact: true }).blur()
  await page.getByRole('button', { name: 'Agregar fecha' }).click()
  await expect(page.getByRole('alert')).toHaveText('Esos días ya están en otra quincena.')
  await page.getByLabel('Desde', { exact: true }).fill('2026-12-19')
  await page.getByLabel('Desde', { exact: true }).blur()
  await page.getByRole('button', { name: 'Agregar fecha' }).click()
  const row = page.getByRole('button', { name: /19 de diciembre al 1 de enero/ })
  await expect(row).toBeVisible()

  await row.click()
  await page.getByLabel('Hasta', { exact: true }).fill('2027-01-02')
  await page.getByLabel('Hasta', { exact: true }).blur()
  await page.getByRole('button', { name: 'Guardar fecha' }).click()
  const longer = page.getByRole('button', { name: /19 de diciembre al 2 de enero/ })
  await longer.click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(longer).toHaveCount(0)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(longer).toBeVisible()
})

test('las fechas de cobro que se escriben no se borran si algo más se guarda', async ({
  page,
  isMobile,
}) => {
  await openWithData(page, '/ajustes')
  if (isMobile) await page.getByRole('button', { name: 'Agregar otra fecha' }).click()
  const until = page.getByLabel('Hasta', { exact: true })
  await expect(until).toHaveValue('2027-01-01')
  await until.fill('2027-01-05')
  await until.blur()
  // This saves by itself, and the list of dates is read again.
  const saturday = page.getByRole('button', { name: 'Sáb', exact: true })
  await saturday.click()
  await expect(saturday).toHaveAttribute('aria-pressed', 'true')
  await expect(until).toHaveValue('2027-01-05')
  await page.getByRole('button', { name: 'Agregar fecha' }).click()
  await expect(page.getByRole('button', { name: /19 de diciembre al 5 de enero/ })).toBeVisible()
})

test('descargar una copia, borrar todo y restaurarla', async ({ page }) => {
  await openWithData(page, '/ajustes')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar una copia' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('call-my-center-2026-12-17.json')
  const file = test.info().outputPath('copia.json')
  await download.saveAs(file)
  const buffer = await readFile(file)
  expect(JSON.parse(buffer.toString()).data.days).toHaveLength(designData.days.length)

  await page.getByRole('button', { name: 'Borrar todo de este equipo' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: 'Borrar todo de este equipo' }).click()
  await page.getByRole('button', { name: 'Borrar todo', exact: true }).click()
  await expect(page).toHaveURL(/bienvenida/)

  const later = page.getByRole('button', { name: 'Seguir en Safari' })
  if (await later.isVisible()) await later.click()
  await page
    .getByLabel('Archivo de la copia')
    .setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer })
  await expect(total(page)).toHaveText('RD$18,860')
})

test('importar pregunta antes de reemplazar y rechaza archivos dañados', async ({ page }) => {
  await openWithData(page, '/ajustes')
  const input = page.getByLabel('Archivo de la copia')
  await input.setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('hola'),
  })
  await expect(page.getByRole('alert')).toHaveText('Ese archivo no es una copia de Call my center.')

  await input.setInputFiles(
    copyFile({ ...designData, days: designData.days.slice(0, 1), entries: [] }),
  )
  const dialog = page.getByRole('dialog', { name: '¿Reemplazar lo que tienes?' })
  await expect(dialog).toContainText('1 día')
  await expect(dialog).toContainText('10 días')
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toHaveCount(0)

  await input.setInputFiles(copyFile({ ...designData, days: [], entries: [] }))
  await dialog.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await expect(page.getByText('Copia restaurada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await page.getByRole('link', { name: 'Hoy' }).click()
  await expect(total(page)).toHaveText('RD$18,860')
})
