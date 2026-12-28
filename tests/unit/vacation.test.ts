import { describe, expect, it } from 'vitest'
import type { DayState } from '@/domain/edit'
import { setHoliday } from '@/domain/edit'
import type { IsoDate } from '@/domain/types'
import { planVacation } from '@/domain/vacation'
import { contextFor, draft, nothing, payFor, settings, terms, write } from './fixtures'

const plan = (from: IsoDate, to: IsoDate, written: Record<IsoDate, DayState> = {}, note = '') =>
  planVacation({ from, to }, note, (date) => ({
    state: written[date] ?? nothing,
    context: contextFor(date),
  }))
const dates = ({ days }: ReturnType<typeof plan>) => days.map(({ date }) => date)

describe('vacaciones de varios días', () => {
  it('anota solo los días de trabajo, y cada uno paga un día normal', () => {
    const result = plan('2027-01-08', '2027-01-12')
    expect(dates(result)).toEqual(['2027-01-08', '2027-01-11', '2027-01-12'])
    for (const { date, state } of result.days)
      expect(payFor(contextFor(date), state).minutes.vacation).toBe(480)
    expect(result.effect).toEqual({
      title: 'Se suman RD$5,760',
      why: '3 días, 24 h. Sin contar 2 días libres.',
      problem: false,
    })
  })

  it('no toca feriados ni días con algo anotado, y lo dice', () => {
    const holiday = setHoliday(nothing, true, contextFor('2027-01-05'))
    const worked = write(contextFor('2027-01-06'), [draft('dispo')])
    const away = write(contextFor('2027-01-07'), [draft('vacation')])
    const result = plan('2027-01-05', '2027-01-11', {
      '2027-01-05': holiday,
      '2027-01-06': worked,
      '2027-01-07': away,
    })
    expect(dates(result)).toEqual(['2027-01-08', '2027-01-11'])
    expect(result.effect.why).toBe(
      '2 días, 16 h. Sin contar 2 días libres y 1 feriado ya marcado. Ya tienen algo anotado y no cambian: 6 de enero y 7 de enero.',
    )
  })

  it('conserva las notas del día y pone la nueva en cada uno', () => {
    const context = contextFor('2027-01-05')
    const noted = write(context, [draft('note', '10:00', '11:00', { note: 'Llamar' })])
    const { days } = plan('2027-01-05', '2027-01-06', { '2027-01-05': noted }, 'Playa')
    expect(days[0]!.state.entries.map(({ note }) => note).sort()).toEqual(['Llamar', 'Playa'])
    expect(days[1]!.state.entries.map(({ note }) => note)).toEqual(['Playa'])
  })

  it('marca los feriados del país, que se pagan sin usar vacaciones', () => {
    const { days, holidays, effect } = plan('2026-12-30', '2027-01-05')
    expect(days.map(({ date }) => date)).toEqual(['2026-12-30', '2026-12-31', '2027-01-05'])
    expect(holidays.map(({ date }) => date)).toEqual(['2027-01-01', '2027-01-04'])
    for (const { date, state } of holidays)
      expect(payFor(contextFor(date), state).minutes.holidayOff).toBe(480)
    expect(effect.title).toBe('Se suman RD$9,600')
    expect(effect.why).toBe(
      '3 días, 24 h. 2 feriados se pagan como día normal, sin usar vacaciones. Sin contar 2 días libres.',
    )
  })

  it('usa el horario y la tarifa de cada fecha', () => {
    // The schedule changes on 14 March 2027.
    const { days, effect } = planVacation({ from: '2027-03-12', to: '2027-03-15' }, '', (date) => ({
      state: nothing,
      context: {
        ...contextFor(date),
        settings,
        terms: date < '2027-03-15' ? terms : { ...terms, hourly: 360_00 },
      },
    }))
    expect(days.map(({ state }) => state.entries[0]!.start)).toEqual([540, 480])
    expect(effect.title).toBe('Se suman RD$4,800')
  })

  it('no deja guardar fechas que no tienen sentido', () => {
    expect(plan('2027-01-08', '2027-01-04').effect).toMatchObject({ problem: true })
    expect(plan('2027-01-04', '2028-01-04').effect.why).toMatch(/hasta 60 días/)
    expect(plan('2027-01-04', '2027-03-04').effect.problem).toBe(false)
    const weekend = plan('2027-01-09', '2027-01-10')
    expect(weekend.days).toEqual([])
    expect(weekend.effect.why).toMatch(/No hay días para poner de vacaciones/)
  })
})
