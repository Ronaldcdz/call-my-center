import { addDays, weekday } from './dates'
import type { Day, Entry, IsoDate, Range, Settings, Terms } from './types'

const DAY = 1440

/** The nth Sunday of a month, 1 is January. */
function nthSunday(year: number, month: number, nth: number): IsoDate {
  const first = `${year}-${String(month).padStart(2, '0')}-01`
  return addDays(first, ((7 - weekday(first)) % 7) + (nth - 1) * 7)
}

const yearOf = (date: IsoDate) => Number(date.slice(0, 4))

/** New York is on summer time from the second Sunday of March to the first Sunday of November. */
export function isSummerTime(date: IsoDate): boolean {
  const year = yearOf(date)
  return date >= nthSunday(year, 3, 2) && date < nthSunday(year, 11, 1)
}

/** The next day the schedule changes by itself. */
export function nextTimeChange(date: IsoDate): IsoDate {
  const year = yearOf(date)
  const changes = [nthSunday(year, 3, 2), nthSunday(year, 11, 1), nthSunday(year + 1, 3, 2)]
  return changes.find((change) => change > date)!
}

/** An end at or before the start is on the next day. */
export const toRange = (start: number, end: number): Range => ({
  start,
  end: end <= start ? end + DAY : end,
})

export const isScheduled = (date: IsoDate, settings: Settings) =>
  settings.weekdays.includes(weekday(date))

/** The shift the person usually has at that time of the year, scheduled that day or not. */
export const usualShift = (date: IsoDate, settings: Settings): Range =>
  isSummerTime(date)
    ? toRange(settings.summerStart, settings.summerEnd)
    : toRange(settings.winterStart, settings.winterEnd)

/** Up to this long there is only a break (docs/decisions/0002-reglas-asumidas.md). */
const LONGEST_SHIFT_WITHOUT_LUNCH = 4 * 60

export const hasLunch = (shift: Range) => shift.end - shift.start > LONGEST_SHIFT_WITHOUT_LUNCH

/** Paid minutes of a day with nothing out of the ordinary. */
export const normalMinutes = (shift: Range, terms: Terms) =>
  Math.max(0, shift.end - shift.start - (hasLunch(shift) ? terms.lunch : 0))

/** Lunch goes 4 h 30 min in, or around the middle when there is no room for it that late. */
function lunchAt(size: number, lunch: number) {
  if (270 + lunch <= size) return 270
  return Math.max(165, Math.floor((size - lunch) / 2))
}

/** The unpaid lunch of a stretch of work, or nothing when it is too short to have one. */
export const usualLunch = (date: IsoDate, work: Range, terms: Terms) =>
  usualPauses(date, work, terms).filter(({ kind }) => kind === 'lunch')

/**
 * The pauses of an ordinary day, counted from the start of the shift: break at 2 h 30 min, lunch at
 * 4 h 30 min and break at 7 h. Their ids depend only on the date, so two devices that fill in the
 * same day end up with one lunch and not two.
 */
export function usualPauses(date: IsoDate, shift: Range, terms: Terms): Entry[] {
  const half = Math.floor(terms.breaks / 2)
  const pauses = [
    { slot: 'break-1', kind: 'break', at: 150, length: half },
    {
      slot: 'lunch',
      kind: 'lunch',
      at: lunchAt(shift.end - shift.start, terms.lunch),
      length: hasLunch(shift) ? terms.lunch : 0,
    },
    { slot: 'break-2', kind: 'break', at: Math.max(420, 270 + terms.lunch), length: half },
  ] as const
  return pauses
    .filter(({ at, length }) => length > 0 && shift.start + at + length <= shift.end)
    .map(({ slot, kind, at, length }) => ({
      id: `${date}:${slot}`,
      date,
      kind,
      start: shift.start + at,
      end: shift.start + at + length,
      double: false,
      note: '',
      assumed: true,
    }))
}

export const usualOf = (day: Day): Range => ({ start: day.usualStart, end: day.usualEnd })
