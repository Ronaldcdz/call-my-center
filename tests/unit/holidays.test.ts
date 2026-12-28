import { describe, expect, it } from 'vitest'
import { eachDay } from '@/domain/dates'
import { statusOf } from '@/domain/describe'
import { applyDraft, setHoliday, workOrdinaryDay } from '@/domain/edit'
import { holidayOn } from '@/domain/holidays'
import { blocksOf } from '@/domain/timeline'
import { contextFor, draft, nothing, payFor, settings, write } from './fixtures'

const listOf = (year: number) =>
  eachDay(`${year}-01-01`, `${year}-12-31`)
    .filter(holidayOn)
    .map((date) => date.slice(5))

describe('feriados de República Dominicana', () => {
  it('2027 es la lista oficial del Ministerio de Trabajo', () => {
    // https://centralnoticias.gob.do/ministerio-de-trabajo-informa-dias-feriados-correspondientes-al-ano-2027/
    expect(listOf(2027)).toEqual(
      '01-01 01-04 01-21 01-25 02-27 03-26 05-01 05-27 08-16 09-24 11-06 12-25'.split(' '),
    )
  })

  it('mueve al lunes los que la ley dice, y no los demás', () => {
    const of2026 = listOf(2026)
    for (const day of ['01-05', '01-26', '05-04', '11-09']) expect(of2026).toContain(day)
    for (const day of ['01-06', '05-01', '11-06']) expect(of2026).not.toContain(day)
    // 1 May on a Sunday goes to the Monday.
    expect(holidayOn('2033-05-02')).toBe('Día del Trabajo')
    // Wednesday 16 August 2028 stays: a presidential term starts. In 2029 it is a Thursday.
    expect(holidayOn('2028-08-16')).toBe('Día de la Restauración')
    expect(holidayOn('2029-08-20')).toBe('Día de la Restauración')
    for (let year = 2026; year <= 2060; year++) expect(listOf(year).length).toBeGreaterThan(10)
  })

  const context = contextFor('2027-01-01')

  it('no suma nada hasta que se confirma', () => {
    expect(statusOf(nothing, '2027-01-01', '2026-12-17', settings)).toBe('holiday')
    expect(statusOf(nothing, '2027-02-27', '2026-12-17', settings)).toBe('off')
    expect(blocksOf(nothing, null, { start: 540, end: 1080 }, true)).toMatchObject([
      { kind: 'holiday' },
    ])
    expect(payFor(context, setHoliday(nothing, true, context)).net).toBe(240_00 * 480)
  })

  it('trabajado paga doble, y se puede desmarcar', () => {
    const worked = workOrdinaryDay(nothing, context)
    expect(payFor(context, worked).net).toBe(480_00 * 480)
    expect(payFor(context, write(context, [draft('meeting', '15:00', '15:30')])).net).toBe(
      480_00 * 480,
    )
    const normal = setHoliday(worked, false, context)
    expect(payFor(context, normal).net).toBe(240_00 * 480)
    expect(workOrdinaryDay(normal, context).day!.holiday).toBe(false)
  })

  it('no deja gastar vacaciones en un feriado', () => {
    expect(applyDraft(nothing, draft('vacation'), context)).toMatchObject({
      ok: false,
      problem: expect.stringMatching(/es feriado/),
    })
  })
})
