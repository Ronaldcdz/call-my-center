import {
  applyDraft,
  removeFromDay,
  startingPoint,
  type DayState,
  type Draft,
  type EditContext,
} from './edit'
import { clock, duration, joinWords, rd, rdOf, timeRange } from './format'
import { holidayOn } from './holidays'
import { length, overlap, payForDay, type DayPay } from './pay'
import { isScheduled } from './schedule'
import type { Entry, IsoDate, Settings, Terms } from './types'

export type DayStatus = 'written' | 'holiday' | 'ahead' | 'missing' | 'off'

export const STATUS_NAMES: Record<Exclude<DayStatus, 'written'>, string> = {
  holiday: 'Feriado',
  ahead: 'Por trabajar',
  missing: 'Sin anotar',
  off: 'Libre',
}

export function statusOf(
  state: DayState,
  date: IsoDate,
  today: IsoDate,
  settings: Settings,
): DayStatus {
  if (state.day) return 'written'
  if (!isScheduled(date, settings)) return 'off'
  if (holidayOn(date)) return 'holiday'
  return date >= today ? 'ahead' : 'missing'
}

export const payOf = (state: DayState, terms: Terms) =>
  state.day ? payForDay(state.day, state.entries, terms) : null

const overIn = (pay: DayPay) =>
  joinWords([...(pay.lunch.over ? ['lunch'] : []), ...(pay.dispo.over ? ['dispo'] : [])])

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const isHolidayOnDayOff = ({ day }: DayState, pay: DayPay) =>
  day !== null && day.holiday && !day.scheduled && pay.paidMinutes === 0

/** What happened that day, in a few words, for the table on a computer. */
export function dayStory(state: DayState, pay: DayPay): string {
  if (state.day?.upvto) return 'UPVTO'
  const { minutes } = pay
  if (isHolidayOnDayOff(state, pay)) return 'Feriado en día libre'
  const parts = [
    ...(minutes.holidayOff ? ['feriado sin trabajar'] : []),
    ...(minutes.holidayWorked ? ['feriado trabajado'] : []),
    ...(minutes.extraDouble ? ['extra al doble'] : []),
    ...(minutes.extra ? [`extra de ${duration(minutes.extra)}`] : []),
    ...(minutes.vacation ? ['vacaciones'] : []),
    ...(pay.vtoMinutes ? [`VTO de ${duration(pay.vtoMinutes)}`] : []),
    ...(pay.meetings ? [`meeting de ${duration(pay.meetingMinutes)}`] : []),
    ...(pay.overMinutes ? [`de más en ${overIn(pay)}`] : []),
    ...(pay.breaks.over ? ['break de más, sin descuento'] : []),
  ]
  return parts.length ? capital(parts.join(', ')) : 'Día normal'
}

/** The same for a phone, where the hours have no column of their own. */
export function dayLine(state: DayState, pay: DayPay): { text: string; over: string } {
  const hours = duration(pay.paidMinutes)
  const { minutes } = pay
  const over = pay.overMinutes ? `${duration(pay.overMinutes)} de más en ${overIn(pay)}` : ''
  if (state.day?.upvto) return { text: 'UPVTO, sin pago', over }
  if (isHolidayOnDayOff(state, pay)) return { text: 'Feriado en día libre', over }
  const only = [
    ...(minutes.holidayOff ? ['Feriado sin trabajar'] : []),
    ...(minutes.holidayWorked ? ['Feriado trabajado'] : []),
    ...(minutes.vacation && !minutes.regular ? ['Vacaciones'] : []),
    ...(minutes.extraDouble && !minutes.regular ? ['Extra al doble'] : []),
    ...(minutes.extra && !minutes.regular ? ['Extra'] : []),
  ][0]
  const beside = [
    ...(pay.vtoMinutes ? [`${duration(pay.vtoMinutes)} de VTO`] : []),
    ...(minutes.regular && minutes.vacation ? [`${duration(minutes.vacation)} de vacaciones`] : []),
    ...(minutes.regular && minutes.extra + minutes.extraDouble
      ? [`${duration(minutes.extra + minutes.extraDouble)} extra`]
      : []),
    ...(pay.meetings ? ['meeting'] : []),
    ...(pay.breaks.over ? [`${duration(pay.breaks.over)} de más de break`] : []),
  ]
  const text = only ? `${only}, ${hours}` : hours
  return { text: beside.length ? `${text}, con ${joinWords(beside)}` : text, over }
}

/** 7 h 45 min pagados, 8 h pagadas, 8 h de vacaciones */
export function paidHours(state: DayState, pay: DayPay): string {
  if (state.day?.upvto) return `${duration(pay.upvtoMinutes)} sin pago`
  const hours = duration(pay.paidMinutes)
  if (pay.minutes.vacation && pay.minutes.vacation === pay.paidMinutes)
    return `${hours} de vacaciones`
  return `${hours} ${pay.paidMinutes % 60 ? 'pagados' : 'pagadas'}`
}

export interface DayRow {
  name: string
  detail: string
  effect: string
  bad: boolean
  /** What opens when the row is chosen. */
  open: { id: string } | { kind: 'dispo' }
}

const NOTHING_OVER = 'Sin tiempo de más'

/** The breakdown of a day: what was taken, how much was allowed and what it did to the pay. */
export function dayRows(state: DayState, pay: DayPay): DayRow[] {
  const { day, entries } = state
  if (!day || day.upvto) return []
  const of = (kind: Entry['kind']) => entries.filter((entry) => entry.kind === kind)
  const minutesOver = (over: number) =>
    over
      ? { effect: `−${rdOf(over * pay.overRate)}`, bad: true }
      : { effect: NOTHING_OVER, bad: false }
  const rows: DayRow[] = []

  for (const vto of of('vto'))
    rows.push({
      name: 'VTO',
      detail: timeRange(vto),
      effect: `−${rdOf(length(vto) * pay.rate)}`,
      bad: true,
      open: vto,
    })
  for (const extra of of('extra'))
    rows.push({
      name: extra.double || day.holiday ? 'Extra al doble' : 'Hora extra',
      detail: timeRange(extra),
      effect: duration(length(extra)),
      bad: false,
      open: extra,
    })
  for (const meeting of of('meeting'))
    rows.push({
      name: 'Meeting',
      detail: timeRange(meeting),
      effect: 'Se paga normal',
      bad: false,
      open: meeting,
    })

  const [lunch] = of('lunch')
  if (lunch) {
    const saved = pay.lunch.allowed - pay.lunch.used
    rows.push({
      name: 'Lunch',
      detail: `${pay.lunch.used} de ${pay.lunch.allowed} min`,
      ...(saved > 0 ? { effect: `${saved} min pagados`, bad: false } : minutesOver(pay.lunch.over)),
      open: lunch,
    })
  }
  const lastBreak = of('break').at(-1)
  if (lastBreak)
    rows.push({
      name: 'Breaks',
      detail: `${pay.breaks.used} de ${pay.breaks.allowed} min`,
      effect: pay.breaks.over ? `${duration(pay.breaks.over)} de más, sin descuento` : NOTHING_OVER,
      bad: false,
      open: lastBreak,
    })
  if (day.start !== null || of('extra').length)
    rows.push({
      name: 'Dispo',
      detail:
        day.dispo === null
          ? `Sin anotar. Te tocan ${pay.dispo.allowed} min`
          : `${pay.dispo.used} de ${pay.dispo.allowed} min`,
      ...(day.dispo === null ? { effect: '', bad: false } : minutesOver(pay.dispo.over)),
      open: { kind: 'dispo' },
    })
  return rows
}

export interface Effect {
  title: string
  why: string
  problem: boolean
}

/** What saving the form would do to the pay, said before saving it. */
export function describeEffect(state: DayState, draft: Draft, context: EditContext): Effect {
  const result = applyDraft(state, draft, { ...context, newId: () => 'new' })
  const say = (title: string, why: string): Effect => ({ title, why, problem: false })
  if (!result.ok) return { title: 'No se puede guardar así', why: result.problem, problem: true }
  if (draft.kind === 'note') return say('No cambia tu pago', 'La verás en esa hora del día.')

  const { terms } = context
  const pay = (target: DayState) => payOf(target, terms)!
  const after = pay(result.state)
  const base = startingPoint(state, context)
  const before = pay(
    draft.id && base.entries.some(({ id }) => id === draft.id)
      ? { ...removeFromDay(base, draft.id), day: base.day }
      : base,
  )
  const size = duration(
    draft.end > draft.start ? draft.end - draft.start : draft.end + 1440 - draft.start,
  )
  const difference = after.net - before.net
  const change = (money: number) =>
    money === 0
      ? 'No cambia tu pago'
      : `Se ${money < 0 ? 'restan' : 'suman'} ${rdOf(Math.abs(money))}`
  /** Working less or more also changes how much dispo is allowed, and that can move the pay. */
  const allowedDispo =
    after.dispo.over !== before.dispo.over
      ? ` Con esas horas te tocan ${after.dispo.allowed} min de dispo.`
      : ''
  const pauseEffect = (use: DayPay['lunch'], what: string) =>
    use.over
      ? say(
          `Se restan ${rdOf(use.over * after.overRate)}`,
          `${duration(use.over)} de más. Te tocan ${use.allowed} min de ${what}.`,
        )
      : say('No se resta nada', `Usaste ${use.used} de ${use.allowed} min de ${what}.`)

  switch (draft.kind) {
    case 'break':
      return after.breaks.over
        ? say(
            'No cambia tu pago',
            `${duration(after.breaks.over)} de más. Te tocan ${after.breaks.allowed} min de break en el día. No se descuenta, pero puede afectar tu attendance.`,
          )
        : pauseEffect(after.breaks, 'break en el día')
    case 'lunch': {
      const saved = after.lunch.allowed - after.lunch.used
      return saved > 0
        ? say(
            `Se suman ${rdOf(saved * after.rate)}`,
            `Tomaste ${after.lunch.used} de ${after.lunch.allowed} min de lunch. El resto se te paga.`,
          )
        : pauseEffect(after.lunch, 'lunch')
    }
    case 'dispo':
      return pauseEffect(after.dispo, 'dispo')
    case 'meeting':
      return say('Se paga normal', `${size}. Se suma a tus meetings del mes.`)
    case 'vto':
      return say(change(difference), `El VTO no se paga: ${size}.${allowedDispo}`)
    case 'upvto':
      return say(
        change(-before.net),
        `Las ${duration(after.upvtoMinutes)} del día quedan sin pago.`,
      )
    case 'extra': {
      const extra = result.state.entries.find(({ id }) => id === (draft.id ?? 'new'))
      const lunch = extra
        ? sum(
            result.state.entries
              .filter(({ kind }) => kind === 'lunch')
              .map((entry) => overlap(entry, extra)),
          )
        : 0
      return say(
        change(difference),
        `${size} a ${rd(draft.double || result.state.day?.holiday ? terms.double : terms.hourly)} la hora${lunch ? `, menos ${duration(lunch)} de lunch` : ''}.${allowedDispo}`,
      )
    }
    case 'vacation': {
      const worked = after.minutes.regular + after.minutes.holidayWorked
      const hours = duration(after.minutes.vacation)
      return worked
        ? say('No cambia tu pago', `${hours} de tu turno pasan a vacaciones.`)
        : say(
            `Se suman ${rdOf(after.byBucket.vacation)}`,
            `${hours} a ${rd(terms.hourly)} la hora.`,
          )
    }
    case 'shift':
      return say(
        `Ese día paga ${rdOf(after.net)}`,
        `${capital(paidHours(result.state, after))}, de ${clock(draft.start)} a ${clock(draft.end)}.`,
      )
  }
}
