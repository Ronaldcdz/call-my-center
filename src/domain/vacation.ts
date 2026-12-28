import { daysBetween, eachDay } from './dates'
import { payOf, type Effect } from './describe'
import { applyDraft, setHoliday, type DayState, type Draft, type EditContext } from './edit'
import { dayAndMonth, duration, joinWords, rdOf } from './format'
import { holidayOn } from './holidays'
import { isScheduled, usualShift } from './schedule'
import type { IsoDate } from './types'

/** Longer than this is most likely a year typed wrong. */
const MOST_DAYS = 60

export interface DaySpan {
  from: IsoDate
  to: IsoDate
}

export interface VacationPlan {
  /** The days that change, each with the whole usual shift as vacation. */
  days: { date: IsoDate; draft: Draft; state: DayState }[]
  /** Public holidays in between that nobody had marked: they are paid without using vacation. */
  holidays: { date: IsoDate; state: DayState }[]
  effect: Effect
}

const count = (days: number, one: string, many: string) => `${days} ${days === 1 ? one : many}`

/**
 * Vacation on several days at once. Only days that would be worked count: days off and holidays
 * stay as they are, and so does any day with something already written down.
 */
export function planVacation(
  { from, to }: DaySpan,
  note: string,
  dayFor: (date: IsoDate) => { state: DayState; context: EditContext },
): VacationPlan {
  const fail = (why: string): VacationPlan => ({
    days: [],
    holidays: [],
    effect: { title: 'No se puede guardar así', why, problem: true },
  })
  if (to < from) return fail('El último día no puede ir antes del primero.')
  if (daysBetween(from, to) >= MOST_DAYS) return fail(`Anota hasta ${MOST_DAYS} días a la vez.`)

  const days: VacationPlan['days'] = []
  const busy: IsoDate[] = []
  let off = 0
  const holidays: VacationPlan['holidays'] = []
  let marked = 0
  let money = 0
  let minutes = 0

  for (const date of eachDay(from, to)) {
    const { state, context } = dayFor(date)
    const { day } = state
    const written =
      day && (day.start !== null || day.upvto || state.entries.some(({ kind }) => kind !== 'note'))
    if (written) busy.push(date)
    else if (day?.holiday) marked++
    else if (!(day?.scheduled ?? isScheduled(date, context.settings))) off++
    else if (holidayOn(date)) {
      const holiday = setHoliday(state, true, context)
      money += payOf(holiday, context.terms)!.net
      holidays.push({ date, state: holiday })
    } else {
      const shift = usualShift(date, context.settings)
      const draft: Draft = {
        kind: 'vacation',
        start: shift.start % 1440,
        end: shift.end % 1440,
        double: false,
        dispo: 0,
        note,
      }
      const result = applyDraft(state, draft, context)
      if (!result.ok) {
        busy.push(date)
        continue
      }
      const pay = payOf(result.state, context.terms)!
      money += pay.byBucket.vacation
      minutes += pay.minutes.vacation
      days.push({ date, draft, state: result.state })
    }
  }

  const skipped = [
    ...(off ? [count(off, 'día libre', 'días libres')] : []),
    ...(marked ? [count(marked, 'feriado ya marcado', 'feriados ya marcados')] : []),
  ]
  const left =
    busy.length === 0
      ? ''
      : busy.length <= 2
        ? `Ya ${busy.length === 1 ? 'tiene' : 'tienen'} algo anotado y no ${busy.length === 1 ? 'cambia' : 'cambian'}: ${joinWords(busy.map(dayAndMonth))}.`
        : `${busy.length} días ya tienen algo anotado y no cambian.`
  const why = [
    ...(days.length ? [`${count(days.length, 'día', 'días')}, ${duration(minutes)}.`] : []),
    ...(holidays.length
      ? [
          `${count(holidays.length, 'feriado se paga', 'feriados se pagan')} como día normal, sin usar vacaciones.`,
        ]
      : []),
    ...(skipped.length ? [`Sin contar ${joinWords(skipped)}.`] : []),
    ...(left ? [left] : []),
  ].join(' ')
  if (days.length === 0) return fail(`No hay días para poner de vacaciones. ${why}`)
  return { days, holidays, effect: { title: `Se suman ${rdOf(money)}`, why, problem: false } }
}
