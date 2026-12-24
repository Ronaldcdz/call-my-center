import { applyDraft, type DayState, type Draft, type EditContext } from '@/domain/edit'
import { payOf } from '@/domain/describe'
import { addPay } from '@/domain/pay'
import type { IsoDate, Settings, Terms } from '@/domain/types'

/** An invented rate: the real one is never in the repository. */
export const terms: Terms = {
  from: '1970-01-01',
  hourly: 240_00,
  double: 480_00,
  lunch: 60,
  breaks: 30,
  dispo: 20,
}

export const settings: Settings = {
  winterStart: 540,
  winterEnd: 1080,
  summerStart: 480,
  summerEnd: 1020,
  weekdays: [1, 2, 3, 4, 5],
  otherDeductions: 0,
  showTaxes: false,
}

export const nothing: DayState = { day: null, entries: [] }

let ids = 0
export const contextFor = (date: IsoDate, over: Partial<EditContext> = {}): EditContext => ({
  date,
  settings,
  terms,
  newId: () => `id-${++ids}`,
  ...over,
})

export const at = (time: string) => {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return hour * 60 + minute
}

export const draft = (
  kind: Draft['kind'],
  from = '9:00',
  to = '18:00',
  more: Partial<Draft> = {},
): Draft => ({
  kind,
  start: at(from),
  end: at(to),
  double: false,
  dispo: 0,
  note: '',
  ...more,
})

/** Writes several things down on the same day, one after the other. */
export function write(context: EditContext, drafts: Draft[], from: DayState = nothing): DayState {
  return drafts.reduce((state, next) => {
    const result = applyDraft(state, next, context)
    if (!result.ok) throw new Error(result.problem)
    return result.state
  }, from)
}

export const payFor = (context: EditContext, state: DayState) => payOf(state, context.terms)!

export const firstBreak = (date: IsoDate) => ({ id: `${date}:break-1` })
export const secondBreak = (date: IsoDate) => ({ id: `${date}:break-2` })
export const usualLunch = (date: IsoDate) => ({ id: `${date}:lunch` })

/** The fortnight of the approved design, 5 to 18 December 2026. The 18th is still to be worked. */
export function designFortnight(over: Partial<EditContext> = {}) {
  const day = (n: number, drafts: Draft[]) => {
    const context = contextFor(`2026-12-${String(n).padStart(2, '0')}`, over)
    const state = write(context, drafts)
    return { date: context.date, state, pay: payFor(context, state) }
  }
  const dispo = (minutes: number) => draft('dispo', '9:00', '18:00', { dispo: minutes })
  const days = [
    day(5, [draft('extra', '9:00', '13:00', { double: true })]),
    day(7, [dispo(16)]),
    day(8, [draft('break', '16:00', '16:20', secondBreak('2026-12-08')), dispo(19)]),
    day(9, [draft('vto', '17:00', '18:00'), dispo(14)]),
    day(10, [dispo(20)]),
    day(11, [draft('vacation')]),
    day(14, [dispo(18)]),
    day(15, [draft('meeting', '15:00', '15:30'), dispo(20)]),
    day(16, [draft('lunch', '13:30', '14:40', usualLunch('2026-12-16')), dispo(15)]),
    day(17, [
      draft('lunch', '13:30', '14:40', usualLunch('2026-12-17')),
      dispo(25),
      draft('note', '10:00', '11:00', { note: 'La pasé completa con un solo cliente.' }),
    ]),
  ]
  return { days, total: addPay(days.map(({ pay }) => pay)) }
}
