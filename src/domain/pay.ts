import { normalMinutes, usualOf } from './schedule'
import type { Day, Entry, Range, Terms } from './types'

/** What each paid minute is counted as. */
export type Bucket =
  'regular' | 'holidayWorked' | 'holidayOff' | 'extra' | 'extraDouble' | 'vacation'

export const BUCKETS: Bucket[] = [
  'regular',
  'holidayWorked',
  'holidayOff',
  'extra',
  'extraDouble',
  'vacation',
]

export interface PauseUse {
  used: number
  allowed: number
  over: number
}

export interface Pay {
  /** Paid minutes, without the time taken in excess. */
  minutes: Record<Bucket, number>
  paidMinutes: number
  /** Lunch and dispo in excess. A long break is not taken away from the pay. */
  overMinutes: number
  vtoMinutes: number
  upvtoMinutes: number
  meetingMinutes: number
  meetings: number
  /**
   * Money as cents × minutes, always whole numbers: `money / 60` is the amount in cents. Dividing
   * only when it is shown keeps the total exact.
   */
  gross: number
  net: number
  byBucket: Record<Bucket, number>
}

export interface DayPay extends Pay {
  lunch: PauseUse
  breaks: PauseUse
  dispo: PauseUse
  /** What an hour of that day is worth, in cents. */
  rate: number
  /** What an hour in excess takes away: the normal rate, also on a day paid double. */
  overRate: number
}

const emptyBuckets = (): Record<Bucket, number> => ({
  regular: 0,
  holidayWorked: 0,
  holidayOff: 0,
  extra: 0,
  extraDouble: 0,
  vacation: 0,
})

export const length = (range: Range) => Math.max(0, range.end - range.start)

export const overlap = (a: Range, b: Range) =>
  Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start))

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

export const rateOf = (bucket: Bucket, terms: Terms) =>
  bucket === 'holidayWorked' || bucket === 'extraDouble' ? terms.double : terms.hourly

export const shiftOf = (day: Day): Range | null =>
  day.start === null || day.end === null ? null : { start: day.start, end: day.end }

const pause = (used: number, allowed: number): PauseUse => ({
  used,
  allowed,
  over: Math.max(0, used - allowed),
})

export function payForDay(day: Day, entries: Entry[], terms: Terms): DayPay {
  // What an ordinary day pays: what an unworked holiday is worth, the most a vacation day can pay,
  // and what an UPVTO takes away.
  const normal = normalMinutes(usualOf(day), terms)
  const minutes = emptyBuckets()
  const of = (kind: Entry['kind']) => entries.filter((entry) => entry.kind === kind)
  const meetings = of('meeting')
  const result = (
    lunch: PauseUse,
    breaks: PauseUse,
    dispo: PauseUse,
    overPaid: number,
    vtoMinutes: number,
    main: Bucket = 'regular',
  ): DayPay => {
    const rate = rateOf(main, terms)
    const byBucket = emptyBuckets()
    for (const bucket of BUCKETS) byBucket[bucket] = minutes[bucket] * rateOf(bucket, terms)
    // The minutes in excess are already out at the rate of the day: give back what is over the normal.
    byBucket[main] += overPaid * (rate - terms.hourly)
    const net = sum(Object.values(byBucket))
    return {
      minutes,
      paidMinutes: sum(Object.values(minutes)),
      overMinutes: lunch.over + dispo.over,
      vtoMinutes,
      upvtoMinutes: day.upvto ? normal : 0,
      meetings: day.upvto ? 0 : meetings.length,
      meetingMinutes: day.upvto ? 0 : sum(meetings.map(length)),
      gross: net + overPaid * terms.hourly,
      net,
      byBucket,
      lunch,
      breaks,
      dispo,
      rate,
      overRate: terms.hourly,
    }
  }

  const none = pause(0, 0)
  if (day.upvto) return result(none, none, none, 0, 0)

  const shift = shiftOf(day)
  const extras = of('extra')
  /** On a holiday every hour is paid double, also the ones written down before marking it. */
  const isDouble = (extra: Entry) => extra.double || day.holiday
  const vacations = of('vacation')
  const vtos = of('vto')

  if (day.holiday && !shift && extras.length === 0) {
    // A day off that is also a holiday was not going to be paid.
    if (day.scheduled) minutes.holidayOff = normal
    return result(none, none, none, 0, 0)
  }

  // A pause inside a VTO did not happen: that time is already unpaid.
  const outsideVto = (entry: Entry) => length(entry) - sum(vtos.map((vto) => overlap(entry, vto)))
  const lunches = of('lunch')
  const lunchTaken = sum(lunches.map(outsideVto))
  const breaksTaken = sum(of('break').map(outsideVto))

  const lunchInside = (range: Range) =>
    sum(
      lunches.map((entry) => {
        const inside = {
          start: Math.max(entry.start, range.start),
          end: Math.min(entry.end, range.end),
        }
        return length(inside) - sum(vtos.map((vto) => overlap(inside, vto)))
      }),
    )

  for (const extra of extras) {
    minutes[isDouble(extra) ? 'extraDouble' : 'extra'] += length(extra) - lunchInside(extra)
  }

  const vtoMinutes = shift ? sum(vtos.map((vto) => overlap(vto, shift))) : 0
  const main: Bucket = shift
    ? day.holiday
      ? 'holidayWorked'
      : 'regular'
    : extras[0] && isDouble(extras[0])
      ? 'extraDouble'
      : 'extra'

  const vacation = sum(
    vacations.map((entry) =>
      shift ? overlap(entry, shift) - lunchInside(entry) : length(entry) - lunchInside(entry),
    ),
  )
  minutes.vacation = Math.min(Math.max(0, vacation), normal)
  if (shift) {
    minutes[main] += Math.max(0, length(shift) - vtoMinutes - lunchInside(shift) - minutes.vacation)
  }

  const lunch = pause(lunchTaken, terms.lunch)
  const breaks = pause(breaksTaken, terms.breaks)
  // Work before taking away any excess. 8 h of it allow `terms.dispo` minutes.
  const worked =
    minutes.regular + minutes.holidayWorked + minutes.extra + minutes.extraDouble + lunch.over
  const dispo = pause(day.dispo ?? 0, Math.round((worked * terms.dispo) / 480))

  // Lunch is already out of the minutes, so only the dispo is left to take away.
  const takenAway = Math.min(minutes[main], dispo.over)
  minutes[main] -= takenAway
  return result(lunch, breaks, dispo, takenAway + lunch.over, vtoMinutes, main)
}

export function addPay(days: Pay[]): Pay {
  const total: Pay = {
    minutes: emptyBuckets(),
    paidMinutes: 0,
    overMinutes: 0,
    vtoMinutes: 0,
    upvtoMinutes: 0,
    meetingMinutes: 0,
    meetings: 0,
    gross: 0,
    net: 0,
    byBucket: emptyBuckets(),
  }
  for (const day of days) {
    for (const bucket of BUCKETS) {
      total.minutes[bucket] += day.minutes[bucket]
      total.byBucket[bucket] += day.byBucket[bucket]
    }
    total.paidMinutes += day.paidMinutes
    total.overMinutes += day.overMinutes
    total.vtoMinutes += day.vtoMinutes
    total.upvtoMinutes += day.upvtoMinutes
    total.meetingMinutes += day.meetingMinutes
    total.meetings += day.meetings
    total.gross += day.gross
    total.net += day.net
  }
  return total
}

/** The terms in force on a date. The oldest ones also cover whatever came before them. */
export function termsOn(date: string, versions: Terms[]): Terms | undefined {
  const sorted = [...versions].sort((a, b) => (a.from < b.from ? -1 : 1))
  return sorted.findLast((terms) => terms.from <= date) ?? sorted[0]
}
