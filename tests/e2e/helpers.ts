import { expect, type Page } from '@playwright/test'
import { makeBackup } from '../../src/data/backup'
import type { Snapshot } from '../../src/data/schema'
import { designFortnight, settings, terms } from '../unit/fixtures'

/** The Thursday of the approved design, at the time its phone shows. */
export const NOW = new Date('2026-12-17T15:04:00-04:00')

const { days } = designFortnight()
export const designData: Snapshot = {
  days: days.map(({ state }) => state.day!),
  entries: days.flatMap(({ state }) => state.entries),
  terms: [terms],
  periods: [{ from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' }],
  settings,
}

export const copyFile = (data: Snapshot = designData) => ({
  name: 'copia.json',
  mimeType: 'application/json',
  buffer: Buffer.from(makeBackup(data, NOW)),
})

/** Opens the app on a fixed day, with nothing saved. */
export async function openApp(page: Page, path = '/') {
  await page.clock.setFixedTime(NOW)
  await page.goto(path)
}

/** Opens the app with the fortnight of the design already in it. */
export async function openWithData(page: Page, path = '/', data: Snapshot = designData) {
  await openApp(page)
  await skipInstall(page)
  await page.getByLabel('Archivo de la copia').setInputFiles(copyFile(data))
  await expect(page.getByTestId('total')).toBeVisible()
  if (path !== '/') await page.goto(path)
}

/** The money of the fortnight, wherever that screen shows it. */
export const total = (page: Page) => page.getByTestId('total')
export const dayPay = (page: Page) => page.getByTestId('day-pay')

/** The computer opens the form with a button in the panel; the phone, with the round one. */
export const openAdd = (page: Page) =>
  page.getByRole('button', { name: /^Agregar( a este día)?$/ }).click()

export const pickKind = (page: Page, name: string) =>
  page
    .getByRole('group', { name: 'Qué agregar' })
    .getByRole('button', { name, exact: true })
    .click()

export async function setTimes(page: Page, from: string, to: string) {
  await page.getByLabel('Desde', { exact: true }).fill(from)
  await page.getByLabel('Hasta', { exact: true }).fill(to)
  await page.getByLabel('Hasta', { exact: true }).blur()
}

export const save = (page: Page) =>
  page.getByRole('button', { name: 'Guardar', exact: true }).click()

/** Skips the guide to install the app, which only an iPhone sees. */
export async function skipInstall(page: Page) {
  const later = page.getByRole('button', { name: 'Seguir en Safari' })
  await expect(page.getByRole('heading', { level: 1 }).or(later).first()).toBeVisible()
  if (await later.isVisible()) await later.click()
}
