import type { IsoDate } from './types'

const DAY_MS = 86_400_000

const toUtc = (date: IsoDate) => Date.parse(`${date}T00:00:00Z`)
const fromUtc = (ms: number): IsoDate => new Date(ms).toISOString().slice(0, 10)

export const addDays = (date: IsoDate, days: number) => fromUtc(toUtc(date) + days * DAY_MS)

export const daysBetween = (from: IsoDate, to: IsoDate) =>
  Math.round((toUtc(to) - toUtc(from)) / DAY_MS)

/** 0 is Sunday. */
export const weekday = (date: IsoDate) => new Date(toUtc(date)).getUTCDay()

export const startOfWeek = (date: IsoDate) => addDays(date, -weekday(date))

export const isIsoDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(toUtc(value)) &&
  fromUtc(toUtc(value)) === value

export const eachDay = (from: IsoDate, to: IsoDate): IsoDate[] =>
  Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) => addDays(from, i))

/** The date on the person's own clock, not in UTC. */
export const localDate = (now: Date): IsoDate =>
  [
    String(now.getFullYear()).padStart(4, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
