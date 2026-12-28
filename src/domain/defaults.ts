import {
  replacedBy,
  startingPoint,
  type DayState,
  type Draft,
  type DraftKind,
  type EditContext,
} from './edit'
import { shiftOf } from './pay'
import { isScheduled, usualShift } from './schedule'
import type { Entry } from './types'

const DAY = 1440

const fromEntry = (entry: Entry): Draft => ({
  kind: entry.kind,
  id: entry.id,
  start: entry.start % DAY,
  end: entry.end % DAY,
  double: entry.double,
  dispo: 0,
  note: entry.note,
})

/** The form already filled in with the most likely answer, so most of the time it is only saved. */
export function defaultDraft(kind: DraftKind, state: DayState, context: EditContext): Draft {
  const { date, settings } = context
  const base = startingPoint(state, context)
  const shift = (base.day && shiftOf(base.day)) ?? usualShift(date, settings)
  const at = (start: number, end: number): Draft => ({
    kind,
    start: (shift.start + start) % DAY,
    end: (shift.start + end) % DAY,
    double: false,
    dispo: 0,
    note: '',
  })
  const length = shift.end - shift.start

  switch (kind) {
    case 'break':
    case 'lunch': {
      // Lunch happens once: choosing it again is to correct it.
      const existing =
        replacedBy(kind, base) ??
        (kind === 'lunch' ? base.entries.find((entry) => entry.kind === 'lunch') : undefined)
      return existing ? fromEntry(existing) : kind === 'lunch' ? at(270, 330) : at(240, 255)
    }
    case 'meeting':
      return at(360, 390)
    case 'vto':
      return at(120, 180)
    case 'note':
      return at(60, 120)
    case 'extra':
      return isScheduled(date, settings) && !base.day?.holiday
        ? at(length, length + 120)
        : { ...at(0, base.day?.holiday ? length : 240), double: true }
    case 'dispo':
      return { ...at(0, length), dispo: base.day?.dispo ?? 0 }
    case 'vacation':
      return { ...at(0, length), days: { from: date, to: date } }
    case 'upvto':
    case 'shift':
      return at(0, length)
  }
}

/** The form for something already written down, or null when it is no longer there. */
export function draftOf(id: string, state: DayState, context: EditContext): Draft | null {
  const entry = startingPoint(state, context).entries.find((other) => other.id === id)
  return entry ? fromEntry(entry) : null
}
