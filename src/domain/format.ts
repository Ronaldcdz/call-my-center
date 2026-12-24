import { weekday } from './dates'
import { toCents } from './money'
import type { IsoDate, Minute, Period, Range } from './types'

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export const SHORT_WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

const parts = (date: IsoDate) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return { year, day, month: MONTHS[month - 1]! }
}

export const monthName = (date: IsoDate) => parts(date).month
export const dayNumber = (date: IsoDate) => parts(date).day
export const weekdayName = (date: IsoDate) => WEEKDAYS[weekday(date)]!
export const shortDay = (date: IsoDate) => `${SHORT_WEEKDAYS[weekday(date)]} ${dayNumber(date)}`

/** 17 de diciembre */
export const dayAndMonth = (date: IsoDate) => `${dayNumber(date)} de ${monthName(date)}`

/** Jueves 17 de diciembre */
export const fullDate = (date: IsoDate) => `${weekdayName(date)} ${dayAndMonth(date)}`

/** 5 al 18 de diciembre, or 19 de diciembre al 1 de enero */
export const dateRange = ({ from, to }: Pick<Period, 'from' | 'to'>) =>
  from.slice(0, 7) === to.slice(0, 7)
    ? `${dayNumber(from)} al ${dayAndMonth(to)}`
    : `${dayAndMonth(from)} al ${dayAndMonth(to)}`

/** Whole pesos of an amount in cents, with thousands: 2,325 */
export const pesos = (cents: number) => Math.round(Math.abs(cents) / 100).toLocaleString('en-US')

/** RD$2,325, with a real minus sign when it is negative. */
export const rd = (cents: number) => `${Math.round(cents / 100) < 0 ? '−' : ''}RD$${pesos(cents)}`

/** The same, for money kept as cents × minutes. */
export const rdOf = (money: number) => rd(toCents(money))
export const pesosOf = (money: number) => pesos(toCents(money))

/** 7 h 45 min */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

/** 1:30, on a 12-hour clock with no am or pm, like the shift is said out loud. */
export function clock(minute: Minute): string {
  const time = minute % 1440
  return `${Math.floor(time / 60) % 12 || 12}:${String(time % 60).padStart(2, '0')}`
}

/** 1 pm, for the hours beside the day. */
export function hourLabel(minute: Minute): string {
  const hour = Math.floor((minute % 1440) / 60)
  return `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`
}

/** 9:00 a 6:00 */
export const timeRange = ({ start, end }: Range) => `${clock(start)} a ${clock(end)}`

/** 13:30, what a time field uses. */
export const toField = (minute: Minute) => {
  const time = minute % 1440
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`
}

export function fromField(value: string): Minute | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.slice(0, 5))
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** lunch y dispo / lunch, breaks y dispo */
export const joinWords = (words: string[]) =>
  words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} y ${words.at(-1)}`

/** 240 or 240.50, what a money field shows. */
export const toMoneyField = (cents: number) =>
  cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)

/** Cents from what was typed, or null when it is not an amount. */
export function fromMoneyField(text: string): number | null {
  const typed = text.trim()
  // 1,240.50 or 240,50: some phones only offer the comma for the cents.
  const value = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(typed)
    ? typed.replaceAll(',', '')
    : typed.replace(/,(\d{1,2})$/, '.$1')
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return null
  return Math.round(Number(value) * 100)
}

/** Whole minutes from what was typed, or null. */
export function fromMinutesField(text: string): number | null {
  const value = Number(text)
  return /^\d{1,4}$/.test(text.trim()) && value <= 1440 ? value : null
}
