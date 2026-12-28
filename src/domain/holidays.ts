import { addDays, weekday } from './dates'
import type { IsoDate } from './types'

/**
 * The public holidays of the Dominican Republic, by the rule of the law that moves some of them
 * (Ley 139-97). The list the Ministerio de Trabajo publishes every year is the last word: when the
 * new one comes out, add it to `tests/unit/holidays.test.ts`.
 */

/** Easter Sunday, with the Gregorian computus. */
function easter(year: number): IsoDate {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return iso(year, Math.floor(n / 31), (n % 31) + 1)
}

const iso = (year: number, month: number, day: number): IsoDate =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

/** Tuesday and Wednesday go to the Monday before; Thursday and Friday, to the Monday after. */
const MOVES = [0, 0, -1, -2, 4, 3, 0]
const moved = (date: IsoDate) => addDays(date, MOVES[weekday(date)]!)

function holidaysOf(year: number): Map<IsoDate, string> {
  const sunday = easter(year)
  const labor = iso(year, 5, 1)
  const restoration = iso(year, 8, 16)
  // A presidential term starts on 16 August every four years (2024, 2028), and then it stays.
  const newTerm = year % 4 === 0
  return new Map([
    [iso(year, 1, 1), 'Año Nuevo'],
    [moved(iso(year, 1, 6)), 'Día de Reyes'],
    [iso(year, 1, 21), 'Día de la Altagracia'],
    [moved(iso(year, 1, 26)), 'Día de Duarte'],
    [iso(year, 2, 27), 'Día de la Independencia'],
    [addDays(sunday, -2), 'Viernes Santo'],
    // The only one that also moves from a Sunday.
    [weekday(labor) === 0 ? addDays(labor, 1) : moved(labor), 'Día del Trabajo'],
    [addDays(sunday, 60), 'Corpus Christi'],
    [newTerm ? restoration : moved(restoration), 'Día de la Restauración'],
    [iso(year, 9, 24), 'Día de las Mercedes'],
    [moved(iso(year, 11, 6)), 'Día de la Constitución'],
    [iso(year, 12, 25), 'Navidad'],
  ])
}

const years = new Map<number, Map<IsoDate, string>>()

/** The name of the holiday on that date, or null when it is an ordinary day. */
export function holidayOn(date: IsoDate): string | null {
  const year = Number(date.slice(0, 4))
  let found = years.get(year)
  if (!found) years.set(year, (found = holidaysOf(year)))
  return found.get(date) ?? null
}
