import { z } from 'zod'
import { isIsoDate } from '@/domain/dates'

// Zod builds faster checks with `eval`, which the published security policy does not allow.
z.config({ jitless: true })

/** The shape of everything saved, checked when a copy is imported or something arrives by sync. */
const isoDate = z.string().refine(isIsoDate, 'fecha inválida')
const cents = z.int().min(0).max(100_000_000)
const minutesOfDay = z.int().min(0).max(1440)
/** Up to the end of the next day: a shift can cross midnight. */
const moment = z.int().min(0).max(2880)
const clockTime = z.int().min(0).max(1439)

export const daySchema = z
  .object({
    date: isoDate,
    scheduled: z.boolean(),
    holiday: z.boolean(),
    usualStart: moment,
    usualEnd: moment,
    start: moment.nullable(),
    end: moment.nullable(),
    dispo: minutesOfDay.nullable(),
    upvto: z.boolean(),
  })
  .refine(
    ({ start, end, usualStart, usualEnd }) =>
      usualStart < usualEnd &&
      (start === null) === (end === null) &&
      (start === null || start < end!),
    'turno inválido',
  )

export const entrySchema = z
  .object({
    id: z.string().min(1).max(64),
    date: isoDate,
    kind: z.enum(['break', 'lunch', 'meeting', 'vto', 'vacation', 'extra', 'note']),
    start: moment,
    end: moment,
    double: z.boolean(),
    note: z.string().max(1000),
    assumed: z.boolean(),
  })
  .refine(({ start, end }) => start < end, 'horas inválidas')

export const termsSchema = z.object({
  from: isoDate,
  hourly: cents,
  double: cents,
  lunch: minutesOfDay,
  breaks: minutesOfDay,
  dispo: minutesOfDay,
})

export const periodSchema = z
  .object({ from: isoDate, to: isoDate, payDate: isoDate })
  .refine(({ from, to }) => from <= to, 'quincena inválida')

export const settingsSchema = z.object({
  winterStart: clockTime,
  winterEnd: clockTime,
  summerStart: clockTime,
  summerEnd: clockTime,
  weekdays: z.array(z.int().min(0).max(6)).max(7),
  otherDeductions: cents,
  showTaxes: z.boolean(),
})

export const snapshotSchema = z.object({
  days: z.array(daySchema).max(20_000),
  entries: z.array(entrySchema).max(200_000),
  terms: z.array(termsSchema).max(1_000),
  periods: z.array(periodSchema).max(2_000),
  settings: settingsSchema.nullable(),
})

/** Everything a person has written down. */
export type Snapshot = z.infer<typeof snapshotSchema>
