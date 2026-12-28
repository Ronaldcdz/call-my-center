import { timeRange } from './format'
import { holidayOn } from './holidays'
import { length, overlap, shiftOf } from './pay'
import {
  hasLunch,
  isScheduled,
  normalMinutes,
  toRange,
  usualLunch,
  usualPauses,
  usualShift,
} from './schedule'
import type { Day, Entry, EntryKind, IsoDate, Range, Settings, Terms } from './types'

/** What the form writes down. `shift`, `dispo` and `upvto` change the day itself. */
export type DraftKind = EntryKind | 'dispo' | 'upvto' | 'shift'

export interface Draft {
  kind: DraftKind
  /** Set when changing something that is already there. */
  id?: string
  start: number
  end: number
  double: boolean
  dispo: number
  note: string
  /** Only for new vacation: the first and the last day, which can be the same one. */
  days?: { from: IsoDate; to: IsoDate }
}

/** Everything written down about one date. `day` is null while nobody has said it was worked. */
export interface DayState {
  day: Day | null
  entries: Entry[]
}

export interface EditContext {
  date: IsoDate
  settings: Settings
  terms: Terms
  newId: () => string
}

export type EditResult = { ok: true; state: DayState } | { ok: false; problem: string }

export const KIND_NAMES: Record<DraftKind, string> = {
  break: 'Break',
  lunch: 'Lunch',
  dispo: 'Dispo',
  meeting: 'Meeting',
  vto: 'VTO',
  upvto: 'UPVTO',
  note: 'Nota',
  extra: 'Hora extra',
  vacation: 'Vacaciones',
  shift: 'Turno',
}

const spoken: Record<EntryKind, string> = {
  break: 'tu break',
  lunch: 'tu lunch',
  meeting: 'tu meeting',
  vto: 'tu VTO',
  vacation: 'tus vacaciones',
  extra: 'tu hora extra',
  note: 'tu nota',
}

const PAUSES: EntryKind[] = ['break', 'lunch', 'meeting']
const isPause = (kind: DraftKind): kind is 'break' | 'lunch' | 'meeting' =>
  PAUSES.includes(kind as EntryKind)

/** Whether something falls completely inside one of these stretches of work. */
const fits = (range: Range, work: Range[]) =>
  work.some((block) => overlap(block, range) === length(range))

const fail = (problem: string): EditResult => ({ ok: false, problem })
const done = (day: Day | null, entries: Entry[]): EditResult => ({
  ok: true,
  state: { day, entries: [...entries].sort((a, b) => a.start - b.start) },
})

/** A public holiday starts out as one; whoever works it as an ordinary day can unmark it. */
export const blankDay = (date: IsoDate, settings: Settings): Day => ({
  date,
  scheduled: isScheduled(date, settings),
  holiday: holidayOn(date) !== null,
  usualStart: usualShift(date, settings).start,
  usualEnd: usualShift(date, settings).end,
  start: null,
  end: null,
  dispo: null,
  upvto: false,
})

/** The day as it goes when nothing special happens: the usual shift with its usual pauses. */
export function ordinaryDay({ date, settings, terms }: EditContext, notes: Entry[] = []): DayState {
  const shift = usualShift(date, settings)
  return {
    day: { ...blankDay(date, settings), start: shift.start, end: shift.end },
    entries: [...usualPauses(date, shift, terms), ...notes].sort((a, b) => a.start - b.start),
  }
}

/** Before the first change, a scheduled day counts as an ordinary one. */
export function startingPoint(state: DayState, context: EditContext): DayState {
  if (state.day) return state
  const notes = state.entries.filter((entry) => entry.kind === 'note')
  return isScheduled(context.date, context.settings)
    ? ordinaryDay(context, notes)
    : { day: blankDay(context.date, context.settings), entries: notes }
}

/** A time after midnight belongs to the end of a shift that crosses it. */
function placeInDay(range: Range, day: Day): Range {
  const shift = shiftOf(day)
  const late = { start: range.start + 1440, end: range.end + 1440 }
  return shift && range.end <= shift.start && late.start < shift.end ? late : range
}

/** The free spot of the work closest to where a pause usually goes. */
function freeSpot(pause: Entry, busy: Range[], work: Range[]): Range | undefined {
  const size = length(pause)
  return [
    { start: pause.start, end: pause.end },
    ...busy.flatMap((other) => [
      { start: other.end, end: other.end + size },
      { start: other.start - size, end: other.start },
    ]),
  ]
    .filter((spot) => fits(spot, work))
    .filter((spot) => busy.every((other) => overlap(spot, other) === 0))
    .sort((a, b) => Math.abs(a.start - pause.start) - Math.abs(b.start - pause.start))[0]
}

const NO_ROOM = 'No queda espacio para tus otras pausas. Cámbialas primero.'

/** Moves the usual pauses out of the way of something the person did write down. */
function settle(entries: Entry[], fixed: Entry, work: Range[]): Entry[] | null {
  const kept = entries.filter((entry) => !(entry.assumed && overlap(entry, fixed) > 0))
  const pushed = entries.filter((entry) => entry.assumed && overlap(entry, fixed) > 0)
  for (const entry of pushed) {
    const busy = [fixed, ...kept].filter(({ kind }) => isPause(kind))
    const free = freeSpot(entry, busy, work)
    if (!free) return null
    kept.push({ ...entry, ...free })
  }
  return kept
}

/**
 * The usual break or lunch that a real one takes the place of: the closest to that time, or the
 * first of the day when there is no time yet.
 */
export function replacedBy(kind: DraftKind, state: DayState, start?: number): Entry | undefined {
  if (kind !== 'break' && kind !== 'lunch') return undefined
  const usual = state.entries.filter((entry) => entry.kind === kind && entry.assumed)
  if (start === undefined) return usual[0]
  const away = (entry: Entry) => Math.abs((entry.start % 1440) - start)
  return usual.sort((a, b) => away(a) - away(b))[0]
}

export function applyDraft(state: DayState, draft: Draft, context: EditContext): EditResult {
  const { date, settings, terms } = context
  const note = draft.note.trim()

  // A note says nothing about whether the day was worked.
  if (draft.kind === 'note') {
    if (!note) return fail('Escribe la nota.')
    const range = placeInDay(toRange(draft.start, draft.end), state.day ?? blankDay(date, settings))
    const entry = makeEntry(draft, range, note, context)
    return done(state.day, [...state.entries.filter(({ id }) => id !== entry.id), entry])
  }

  const base = startingPoint(state, context)
  const day = base.day!
  const others = base.entries.filter(({ id }) => id !== draft.id)
  const notes = others.filter((entry) => entry.kind === 'note')

  if (draft.kind === 'upvto') {
    const text = note
      ? [makeEntry({ ...draft, kind: 'note' }, usualShift(date, settings), note, context)]
      : []
    return done({ ...day, upvto: true, start: null, end: null, dispo: null }, [...notes, ...text])
  }
  if (day.upvto) return fail('Ese día está como UPVTO. Bórralo para anotar otra cosa.')

  const shift = shiftOf(day)
  const range = placeInDay(toRange(draft.start, draft.end), day)
  const extras = others.filter((entry) => entry.kind === 'extra')
  const work = [...(shift ? [shift] : []), ...extras]

  if (draft.kind === 'shift') {
    if (length(range) > 16 * 60) return fail('Un turno no puede pasar de 16 horas.')
    if (extras.some((extra) => overlap(extra, range) > 0))
      return fail('Ese turno se cruza con tu hora extra.')
    const confirmed = others.filter((entry) => !entry.assumed)
    const outside = confirmed.find(
      (entry) =>
        entry.kind !== 'note' &&
        entry.kind !== 'extra' &&
        !fits(entry, isPause(entry.kind) ? [range, ...extras] : [range]),
    )
    if (outside)
      return fail(
        `${capital(spoken[outside.kind])} de ${timeRange(outside)} queda fuera de ese turno.`,
      )
    const next = { ...day, start: range.start, end: range.end }
    // The usual pauses move with the shift, except the ones already written down.
    const missing = usualPauses(date, range, terms).filter(
      (usual) => base.entries.some(({ id, assumed }) => id === usual.id && assumed) || !shift,
    )
    let entries = confirmed
    for (const usual of missing) {
      const busy = entries.filter(({ kind }) => isPause(kind))
      const free = freeSpot(usual, busy, [range])
      if (!free) return fail(NO_ROOM)
      entries = [...entries, { ...usual, ...free }]
    }
    return done(next, entries)
  }

  if (draft.kind === 'dispo') {
    if (!Number.isInteger(draft.dispo) || draft.dispo < 0 || draft.dispo > 1440)
      return fail('Escribe los minutos de dispo.')
    if (work.length === 0) return fail('Primero anota las horas que trabajaste ese día.')
    const text = note ? [makeEntry({ ...draft, kind: 'note' }, work[0]!, note, context)] : []
    return done({ ...day, dispo: draft.dispo }, [...others, ...text])
  }

  const entry = makeEntry(draft, range, note, context)
  const crossing = (kinds: EntryKind[]) =>
    others.find(
      (other) => kinds.includes(other.kind) && !other.assumed && overlap(other, entry) > 0,
    )
  const crosses = (other: Entry) =>
    fail(`Esa hora se cruza con ${spoken[other.kind]} de ${timeRange(other)}.`)

  if (isPause(draft.kind)) {
    if (work.length === 0) return fail('Primero anota las horas que trabajaste ese día.')
    if (!fits(entry, work))
      return fail(`Esa hora está fuera de tu turno, de ${timeRange(work[0]!)}.`)
    const clash = crossing(['break', 'lunch', 'meeting'])
    if (clash) return crosses(clash)
    const settled = settle(others, entry, shift ? [shift] : work)
    if (!settled) return fail(NO_ROOM)
    return done(day, [...settled, entry])
  }

  if (draft.kind === 'vto') {
    if (!shift) return fail('Ese día no tiene turno para darle VTO.')
    if (overlap(shift, entry) < length(entry))
      return fail(`Esa hora está fuera de tu turno, de ${timeRange(shift)}.`)
    const clash = crossing(['vto', 'vacation'])
    return clash ? crosses(clash) : done(day, [...others, entry])
  }

  if (draft.kind === 'extra') {
    if (length(entry) > 16 * 60) return fail('Una hora extra no puede pasar de 16 horas.')
    if (shift && overlap(shift, entry) > 0)
      return fail(`Esas horas ya están en tu turno, de ${timeRange(shift)}.`)
    const clash = crossing(['extra', 'vacation'])
    if (clash) return crosses(clash)
    const kept = shift ? others : withLunch(base, others, entry, terms)
    const stray = kept.find(({ kind, ...range }) => isPause(kind) && !fits(range, [...work, entry]))
    if (stray)
      return fail(
        `${capital(spoken[stray.kind])} de ${timeRange(stray)} queda fuera de esa hora extra. Cámbialo primero.`,
      )
    return done(day, [...kept, entry])
  }

  // Vacation: a whole day replaces the shift; a part of it is only counted apart.
  const clash = crossing(['vto', 'extra', 'vacation'])
  if (clash) return crosses(clash)
  const wholeDay =
    !shift || length(entry) >= normalMinutes(shift, terms) || overlap(entry, shift) === 0
  if (!wholeDay) return done(day, [...others, entry])
  if (day.holiday)
    return fail('Ese día es feriado: se te paga sin usar vacaciones. Márcalo en el día.')
  if (
    others.some((other) => !other.assumed && other.kind !== 'note' && other.kind !== 'vacation') ||
    day.dispo
  )
    return fail('Ese día ya tiene horas trabajadas. Bórralo para ponerlo de vacaciones.')
  return done({ ...day, start: null, end: null, dispo: null }, [
    ...others.filter((other) => !other.assumed),
    entry,
  ])
}

/** A long day of extra hours has its unpaid lunch, unless someone wrote it down or took it out. */
function withLunch(base: DayState, others: Entry[], extra: Entry, terms: Terms): Entry[] {
  const before = base.entries.find(({ id }) => id === extra.id)
  const assumed = others.find(({ kind, assumed }) => kind === 'lunch' && assumed)
  if (others.some(({ kind, assumed }) => kind === 'lunch' && !assumed)) return others
  if (assumed && !(before && overlap(assumed, before) > 0)) return others
  if (before && hasLunch(before) && !assumed) return others
  return [...others.filter((entry) => entry !== assumed), ...usualLunch(extra.date, extra, terms)]
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function makeEntry(draft: Draft, range: Range, note: string, context: EditContext): Entry {
  return {
    id: draft.id ?? context.newId(),
    date: context.date,
    kind: draft.kind as EntryKind,
    start: range.start,
    end: range.end,
    double: draft.kind === 'extra' && draft.double,
    note,
    assumed: false,
  }
}

/** Takes one thing out. With no work left, the day goes back to not being written down. */
export function removeFromDay(state: DayState, target: string | 'dispo' | 'day'): DayState {
  if (target === 'day')
    return { day: null, entries: state.entries.filter((entry) => entry.kind === 'note') }
  if (target === 'dispo') return { ...state, day: state.day && { ...state.day, dispo: null } }
  const { day } = state
  const left = state.entries.filter(({ id }) => id !== target)
  const shift = day && shiftOf(day)
  const work = [...(shift ? [shift] : []), ...left.filter(({ kind }) => kind === 'extra')]
  // Pauses taken during an extra hour go away with it.
  const entries = left.filter(
    (entry) => !isPause(entry.kind) || work.some((block) => overlap(block, entry) > 0),
  )
  const empty =
    day &&
    !day.upvto &&
    !day.holiday &&
    !shiftOf(day) &&
    entries.every(({ kind }) => kind === 'note')
  return { day: empty ? null : day, entries }
}

/**
 * Marks or unmarks a holiday. A day nobody has written down becomes an unworked holiday; one with
 * hours keeps them and only changes what they pay.
 */
export function setHoliday(state: DayState, holiday: boolean, context: EditContext): DayState {
  const { day, entries } = state
  if (holiday)
    return { day: { ...(day ?? blankDay(context.date, context.settings)), holiday }, entries }
  if (!day) return state
  const worked = shiftOf(day) || day.upvto || entries.some(({ kind }) => kind !== 'note')
  return { day: worked ? { ...day, holiday } : null, entries }
}

/** Writes down the usual shift, keeping the notes and whether it is a holiday. */
export function workOrdinaryDay(state: DayState, context: EditContext): DayState {
  const ordinary = ordinaryDay(
    context,
    state.entries.filter(({ kind }) => kind === 'note'),
  )
  return {
    day: { ...ordinary.day!, holiday: state.day?.holiday ?? ordinary.day!.holiday },
    entries: ordinary.entries,
  }
}
