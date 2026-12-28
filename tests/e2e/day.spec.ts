import { expect, test } from '@playwright/test'
import { dayPay, openAdd, openWithData, pickKind, save, setTimes, total } from './helpers'

test('muestra el día y la quincena del diseño', async ({ page }) => {
  await openWithData(page)
  await expect(total(page)).toHaveText('RD$18,860')
  await expect(dayPay(page)).toHaveText('RD$1,860')
  await expect(page.getByRole('button', { name: /Lunch.*1:30 a 2:40/ }).first()).toBeVisible()
})

test('un break largo no se descuenta y se deshace, y el lunch se corrige', async ({ page }) => {
  await openWithData(page)
  await openAdd(page)
  await setTimes(page, '16:00', '16:20')
  await expect(page.getByTestId('effect')).toContainText('No cambia tu pago')
  await expect(page.getByTestId('effect')).toContainText('5 min de más')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,860')
  // It took the place of the usual 4:00 break, so there are still two.
  const last = page.getByRole('button', { name: /Break.*4:00 a 4:20/ })
  await expect(last).toHaveCount(1)

  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(last).toHaveCount(0)
  await expect(dayPay(page)).toHaveText('RD$1,860')

  await page
    .getByRole('button', { name: /(Jueves 17.*)?Lunch.*1:30 a 2:40/ })
    .last()
    .click()
  await expect(page.getByLabel('Hasta', { exact: true })).toHaveValue('14:40')
  await setTimes(page, '13:30', '14:15')
  await expect(page.getByTestId('effect')).toContainText('Se suman RD$60')
  await save(page)
  // 15 minutes less of lunch, and with that much work 21 minutes of dispo are allowed: 4 over.
  await expect(dayPay(page)).toHaveText('RD$1,964')
})

test('cada tipo dice su efecto y lo guarda', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-14')
  await expect(dayPay(page)).toHaveText('RD$1,920')

  await openAdd(page)
  await pickKind(page, 'Meeting')
  await setTimes(page, '15:00', '15:30')
  await expect(page.getByTestId('effect')).toContainText('Se paga normal')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,920')

  await openAdd(page)
  await pickKind(page, 'VTO')
  await setTimes(page, '17:00', '18:00')
  await expect(page.getByTestId('effect')).toContainText('Se restan RD$240')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,680')

  await openAdd(page)
  await pickKind(page, 'Hora extra')
  await page.getByRole('button', { name: /Día de semana/ }).click()
  await setTimes(page, '18:00', '20:00')
  await expect(page.getByTestId('effect')).toContainText('2 h a RD$240 la hora')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$2,160')

  await openAdd(page)
  await pickKind(page, 'Dispo')
  await page.getByLabel('Minutos de dispo').fill('30')
  await expect(page.getByTestId('effect')).toContainText('Se restan')
  await save(page)
  await expect(dayPay(page)).not.toHaveText('RD$2,160')

  await openAdd(page)
  await pickKind(page, 'Nota')
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled()
  await page.getByLabel('Nota', { exact: true }).fill('Todo tranquilo')
  await save(page)
  await expect(page.getByText('Todo tranquilo').first()).toBeVisible()

  await openAdd(page)
  await pickKind(page, 'UPVTO')
  await expect(page.getByTestId('effect')).toContainText('Las 8 h del día quedan sin pago')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$0')

  await page.getByRole('button', { name: /UPVTO/ }).first().click()
  await page.getByRole('button', { name: 'Borrar este día' }).click()
  await expect(page.getByText('Sin anotar').first()).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('button', { name: /UPVTO/ }).first()).toBeVisible()
})

test('no deja guardar lo que se cruza, y dice por qué', async ({ page }) => {
  await openWithData(page, '/agregar?tipo=meeting')
  await setTimes(page, '14:00', '15:00')
  await expect(page.getByTestId('effect')).toContainText('se cruza con tu lunch de 1:30 a 2:40')
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled()
})

test('sábado con horas extra, vacaciones y feriado', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-19')
  await openAdd(page)
  await expect(page.getByRole('button', { name: /No agendado o feriado/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await setTimes(page, '9:00'.padStart(5, '0'), '13:00')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await page.getByRole('button', { name: /Hora extra.*9:00 a 1:00/ }).click()
  await page.getByRole('button', { name: 'Borrar', exact: true }).click()
  await expect(page.getByText('Libre').first()).toBeVisible()

  await page.goto('/agregar?dia=2026-12-21&tipo=vacation')
  await expect(page.getByTestId('effect')).toContainText('8 h a RD$240 la hora')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,920')

  await page.goto('/?dia=2026-12-22')
  await page.getByRole('switch', { name: /Es feriado/ }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await page.getByRole('button', { name: 'Trabajé este feriado' }).click()
  await expect(dayPay(page)).toHaveText('RD$3,840')
  await page.getByRole('switch', { name: /Es feriado/ }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
})

test('cambiar el turno de un día', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-14')
  await page.getByRole('button', { name: 'Cambiar o borrar el turno' }).click()
  await setTimes(page, '10:00', '18:00')
  await expect(page.getByTestId('effect')).toContainText('Ese día paga RD$1,680')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,680')
  await expect(page.getByRole('button', { name: /Lunch.*2:30 a 3:30/ }).first()).toBeVisible()
})

test('lo que se está escribiendo sobrevive a una recarga', async ({ page }) => {
  await openWithData(page, '/agregar?tipo=note')
  await page.getByLabel('Nota', { exact: true }).fill('Cliente de una hora')
  await page.reload()
  await expect(page.getByLabel('Nota', { exact: true })).toHaveValue('Cliente de una hora')
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await expect(dayPay(page)).toBeVisible()
  await openAdd(page)
  await pickKind(page, 'Nota')
  await expect(page.getByLabel('Nota', { exact: true })).toHaveValue('')
})

test('moverse entre días y semanas, y volver a hoy', async ({ page }) => {
  await openWithData(page)
  await page.getByRole('button', { name: 'Semana anterior' }).click()
  await expect(page.getByRole('heading', { name: 'Jueves 10 de diciembre' })).toBeVisible()
  await page
    .getByRole('button', { name: /^Mar\s*8 de diciembre/ })
    .first()
    .click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Jueves 10 de diciembre' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver a hoy' }).click()
  await expect(page.getByRole('heading', { name: 'Jueves 17 de diciembre' })).toBeVisible()
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(page.getByText('19 de diciembre al 1 de enero').first()).toBeVisible()
})

test('salir del formulario con Atrás descarta lo que se escribía', async ({ page }) => {
  await openWithData(page)
  await openAdd(page)
  await setTimes(page, '10:00', '10:45')
  await page.goBack()
  await expect(dayPay(page)).toBeVisible()
  await openAdd(page)
  await expect(page.getByLabel('Desde', { exact: true })).toHaveValue('11:30')
})

test('un formulario abierto pasada la medianoche guarda en el día en que se abrió', async ({
  page,
}) => {
  await openWithData(page)
  await openAdd(page)
  await setTimes(page, '16:00', '16:20')
  await page.clock.setFixedTime(new Date('2026-12-18T00:01:00-04:00'))
  // What the app does by itself every 30 seconds and when it is opened again.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByText('Jueves 17 de diciembre').first()).toBeVisible()
  await save(page)
  await expect(page.getByRole('heading', { name: 'Jueves 17 de diciembre' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Break.*4:00 a 4:20/ }).first()).toBeVisible()
})

test('corregir el lunch desde Agregar conserva su nota', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-14')
  for (const [end, note] of [
    ['14:35', 'Se cayó el sistema'],
    ['14:40', ''],
  ] as const) {
    await openAdd(page)
    await pickKind(page, 'Lunch')
    await page.getByLabel('Hasta', { exact: true }).fill(end)
    if (note) await page.getByLabel('Nota (opcional)').fill(note)
    await save(page)
    await expect(dayPay(page)).toBeVisible()
  }
  await openAdd(page)
  await pickKind(page, 'Lunch')
  await expect(page.getByLabel('Nota (opcional)')).toHaveValue('Se cayó el sistema')
})

test('un feriado trabajado como hora extra no ofrece reemplazarlo por el turno', async ({
  page,
}) => {
  await openWithData(page, '/?dia=2026-12-22')
  await page.getByRole('switch', { name: /Es feriado/ }).click()
  await expect(page.getByRole('button', { name: 'Trabajé este feriado' })).toBeVisible()
  await openAdd(page)
  await pickKind(page, 'Hora extra')
  await setTimes(page, '09:00', '13:00')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await expect(page.getByRole('button', { name: 'Trabajé este feriado' })).toHaveCount(0)
})

test('vacaciones de varios días se anotan y se deshacen juntas', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-21')
  await openAdd(page)
  await pickKind(page, 'Vacaciones')
  // One day keeps the hours, for half a day of vacation.
  await expect(page.getByLabel('Desde', { exact: true })).toBeVisible()
  await page.getByLabel('Primer día').fill('2026-12-22')
  await page.getByLabel('Primer día').blur()
  await expect(page.getByLabel('Último día')).toHaveValue('2026-12-22')
  await page.getByLabel('Último día').fill('2026-12-28')
  await page.getByLabel('Último día').blur()
  await expect(page.getByLabel('Desde', { exact: true })).toHaveCount(0)
  await expect(page.getByTestId('effect')).toContainText('Se suman RD$9,600')
  await expect(page.getByTestId('effect')).toContainText(
    '4 días, 32 h. 1 feriado se paga como día normal',
  )

  // Reloading does not lose the dates.
  await page.reload()
  await expect(page.getByLabel('Último día')).toHaveValue('2026-12-28')
  await save(page)
  await expect(page.getByRole('heading', { name: 'Martes 22 de diciembre' })).toBeVisible()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await expect(total(page)).toHaveText('RD$9,600')

  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(total(page)).toHaveText('RD$0')
})

test('las vacaciones no dejan poner el último día antes del primero', async ({ page }) => {
  await openWithData(page, '/agregar?dia=2026-12-21&tipo=vacation')
  await page.getByLabel('Último día').fill('2026-12-18')
  await page.getByLabel('Último día').blur()
  await expect(page.getByTestId('effect')).toContainText('no puede ir antes del primero')
  await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeDisabled()
  await pickKind(page, 'Break')
  await expect(page.getByLabel('Primer día')).toHaveCount(0)
})

test('un feriado del país sale con su nombre y se confirma', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-25')
  await expect(page.getByText('Es feriado: Navidad.')).toBeVisible()
  // It has not come yet, so it cannot have been worked.
  await expect(page.getByRole('button', { name: 'Trabajé este feriado' })).toHaveCount(0)
  await page.getByRole('button', { name: 'No trabajo este feriado' }).click()
  await expect(dayPay(page)).toHaveText('RD$1,920')
  await page.getByRole('switch', { name: /Es feriado/ }).click()
  await expect(page.getByText('Es feriado: Navidad.')).toBeVisible()

  await page.clock.setFixedTime(new Date('2026-12-25T18:30:00-04:00'))
  await page.reload()
  await page.getByRole('button', { name: 'Trabajé este feriado' }).click()
  await expect(dayPay(page)).toHaveText('RD$3,840')
})

test('un sábado largo trae su lunch sin pago', async ({ page }) => {
  await openWithData(page, '/?dia=2026-12-19')
  await openAdd(page)
  await setTimes(page, '10:00', '18:00')
  await expect(page.getByTestId('effect')).toContainText('menos 1 h de lunch')
  await save(page)
  await expect(dayPay(page)).toHaveText('RD$3,360')
  await expect(page.getByRole('button', { name: /Lunch.*2:30 a 3:30/ }).first()).toBeVisible()
})
