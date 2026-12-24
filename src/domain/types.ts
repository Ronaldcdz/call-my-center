/** A calendar date as `YYYY-MM-DD`, with no time zone. */
export type IsoDate = string

/** Minutes since midnight of the day an entry belongs to. Past 1440 it is already the next day. */
export type Minute = number

export type EntryKind = 'break' | 'lunch' | 'meeting' | 'vto' | 'vacation' | 'extra' | 'note'

export interface Day {
  date: IsoDate
  /** Whether the person was scheduled to work that day when it was written down. */
  scheduled: boolean
  holiday: boolean
  /**
   * The usual shift of that date when it was written down. It is what vacation, an unworked holiday
   * and an UPVTO are worth, and it stays the same when the schedule changes later.
   */
  usualStart: Minute
  usualEnd: Minute
  /** The shift. Both are null when there was none: a day off, vacation, or an unworked holiday. */
  start: Minute | null
  end: Minute | null
  /** Dispo minutes of the whole day, or null when nobody wrote them down. */
  dispo: number | null
  /** The whole day without pay. */
  upvto: boolean
}

export interface Entry {
  id: string
  date: IsoDate
  kind: EntryKind
  start: Minute
  end: Minute
  /** Only for `extra`: paid at the double rate. */
  double: boolean
  note: string
  /** A usual pause the app filled in, that nobody has confirmed yet. */
  assumed: boolean
}

/** What a person is paid and allowed, from a date on. Money is in cents. */
export interface Terms {
  from: IsoDate
  hourly: number
  double: number
  lunch: number
  breaks: number
  /** Dispo minutes for every 8 hours of work. */
  dispo: number
}

export interface Settings {
  winterStart: Minute
  winterEnd: Minute
  summerStart: Minute
  summerEnd: Minute
  /** Scheduled weekdays, 0 is Sunday. */
  weekdays: number[]
  /** Fixed deduction on every payday, in cents. */
  otherDeductions: number
  showTaxes: boolean
}

export interface Period {
  from: IsoDate
  to: IsoDate
  payDate: IsoDate
}

export interface Range {
  start: Minute
  end: Minute
}
