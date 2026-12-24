import { addDays, daysBetween } from './dates'
import type { IsoDate, Period } from './types'

export interface FoundPeriod extends Period {
  /** False while the app is only guessing it. */
  confirmed: boolean
}

const LENGTH = 14
const DAYS_UNTIL_PAID = 10

/** The only period known when the app was made. Guesses are counted from it until there are others. */
const ANCHOR: Period = { from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' }

/** The period a date belongs to: one the person wrote down, or a guess of 14 days next to those. */
export function periodFor(date: IsoDate, saved: Period[]): FoundPeriod {
  const sorted = [...saved].sort((a, b) => (a.from < b.from ? -1 : 1))
  const own = sorted.find((period) => period.from <= date && date <= period.to)
  if (own) return { ...own, confirmed: true }

  const before = sorted.findLast((period) => period.to < date)
  const after = sorted.find((period) => period.from > date)
  const reference = before ?? after ?? ANCHOR
  const firstDay = before ? addDays(before.to, 1) : reference.from
  const steps = Math.floor(daysBetween(firstDay, date) / LENGTH)
  const from = addDays(firstDay, steps * LENGTH)
  let to = addDays(from, LENGTH - 1)
  if (after && to >= after.from) to = addDays(after.from, -1)
  const lag = before || after ? daysBetween(reference.to, reference.payDate) : DAYS_UNTIL_PAID
  return { from, to, payDate: addDays(to, lag), confirmed: false }
}

export const nextPeriod = (period: Period, saved: Period[]) =>
  periodFor(addDays(period.to, 1), saved)

export const previousPeriod = (period: Period, saved: Period[]) =>
  periodFor(addDays(period.from, -1), saved)

/** Why a period cannot be saved, or null. `replacing` is the one being edited. */
export function periodProblem(period: Period, saved: Period[], replacing?: IsoDate): string | null {
  if (!period.from || !period.to || !period.payDate) return 'Faltan fechas.'
  if (period.to < period.from) return 'La fecha final va después de la inicial.'
  if (daysBetween(period.from, period.to) > 30) return 'Una quincena no puede pasar de 31 días.'
  if (period.payDate < period.to) return 'El cobro va después de que termina la quincena.'
  const clash = saved.find(
    (other) => other.from !== replacing && other.from <= period.to && period.from <= other.to,
  )
  return clash ? 'Esos días ya están en otra quincena.' : null
}
