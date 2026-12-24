import { describe, expect, it } from 'vitest'
import { fromMoneyField } from '@/domain/format'
import { addDays, eachDay, isIsoDate, localDate, startOfWeek } from '@/domain/dates'
import { nextPeriod, periodFor, periodProblem, previousPeriod } from '@/domain/periods'
import { isSummerTime, nextTimeChange, usualPauses, usualShift } from '@/domain/schedule'
import { settings, terms } from './fixtures'

describe('horario según la hora de Estados Unidos', () => {
  it.each([
    ['2026-10-31', true],
    ['2026-11-01', false],
    ['2026-12-17', false],
    ['2027-03-13', false],
    ['2027-03-14', true],
    ['2027-11-06', true],
    ['2027-11-07', false],
  ])('%s', (date, summer) => {
    expect(isSummerTime(date)).toBe(summer)
    expect(usualShift(date, settings)).toEqual(
      summer ? { start: 480, end: 1020 } : { start: 540, end: 1080 },
    )
  })

  it('dice cuándo es el próximo cambio', () => {
    expect(nextTimeChange('2026-12-17')).toBe('2027-03-14')
    expect(nextTimeChange('2027-03-14')).toBe('2027-11-07')
    expect(nextTimeChange('2027-11-07')).toBe('2028-03-12')
  })
})

describe('pausas de siempre', () => {
  const times = (start: number, end: number) =>
    usualPauses('2026-12-17', { start, end }, terms).map((pause) => [
      pause.kind,
      pause.start,
      pause.end,
    ])

  it('son las del turno de 9 a 6, y se mueven con la entrada', () => {
    expect(times(540, 1080)).toEqual([
      ['break', 690, 705],
      ['lunch', 810, 870],
      ['break', 960, 975],
    ])
    expect(times(480, 1020)).toEqual([
      ['break', 630, 645],
      ['lunch', 750, 810],
      ['break', 900, 915],
    ])
  })

  it('un turno corto no lleva lunch', () => {
    expect(times(540, 780)).toEqual([['break', 690, 705]])
  })

  it('tienen el mismo id en cualquier equipo', () => {
    const ids = () =>
      usualPauses('2026-12-17', { start: 540, end: 1080 }, terms).map(({ id }) => id)
    expect(ids()).toEqual(ids())
    expect(new Set(ids()).size).toBe(3)
  })
})

describe('quincenas', () => {
  const december = { from: '2026-12-05', to: '2026-12-18', payDate: '2026-12-28' }

  it('sin fechas, propone la del 5 al 18 de diciembre y siguientes', () => {
    expect(periodFor('2026-12-17', [])).toEqual({ ...december, confirmed: false })
    expect(periodFor('2026-12-19', [])).toEqual({
      from: '2026-12-19',
      to: '2027-01-01',
      payDate: '2027-01-11',
      confirmed: false,
    })
    expect(periodFor('2026-12-04', [])).toMatchObject({ from: '2026-11-21', to: '2026-12-04' })
  })

  it('respeta una quincena de 15 días y sigue desde ella', () => {
    const long = { from: '2027-01-02', to: '2027-01-16', payDate: '2027-01-25' }
    expect(periodFor('2027-01-16', [long])).toEqual({ ...long, confirmed: true })
    expect(nextPeriod(long, [long])).toMatchObject({
      from: '2027-01-17',
      to: '2027-01-30',
      payDate: '2027-02-08',
    })
    expect(previousPeriod(long, [long])).toMatchObject({ from: '2026-12-19', to: '2027-01-01' })
  })

  it('no deja días sin quincena ni en dos a la vez', () => {
    const saved = [december, { from: '2027-01-10', to: '2027-01-24', payDate: '2027-02-02' }]
    for (const date of eachDay('2026-10-01', '2027-04-01')) {
      const period = periodFor(date, saved)
      expect(period.from <= date && date <= period.to).toBe(true)
      expect(periodFor(period.from, saved)).toEqual(period)
      expect(periodFor(period.to, saved)).toEqual(period)
    }
  })

  it('explica por qué unas fechas no sirven', () => {
    const next = { from: '2026-12-19', to: '2027-01-01', payDate: '2027-01-11' }
    expect(periodProblem(next, [december])).toBeNull()
    expect(periodProblem({ ...next, from: '2026-12-18' }, [december])).toMatch(/otra quincena/)
    expect(periodProblem({ ...december, to: '2026-12-19' }, [december], december.from)).toBeNull()
    expect(periodProblem({ ...next, to: '2026-12-01' }, [])).toMatch(/después de la inicial/)
    expect(periodProblem({ ...next, to: '2027-03-01' }, [])).toMatch(/31 días/)
    expect(periodProblem({ ...next, payDate: '2026-12-31' }, [])).toMatch(/cobro/)
    expect(periodProblem({ ...next, payDate: '' }, [])).toMatch(/Faltan/)
  })
})

describe('fechas', () => {
  it('suma días sin depender de la zona horaria', () => {
    expect(addDays('2027-03-13', 2)).toBe('2027-03-15')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    expect(startOfWeek('2026-12-17')).toBe('2026-12-13')
    expect(localDate(new Date(2026, 11, 17, 23, 59))).toBe('2026-12-17')
  })

  it('reconoce fechas que no existen', () => {
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('hoy')).toBe(false)
  })
})

describe('campos de dinero', () => {
  it.each([
    ['240', 240_00],
    ['240.5', 240_50],
    ['240,50', 240_50],
    ['1,240', 1240_00],
    ['1,240.50', 1240_50],
    [' 0 ', 0],
    ['', null],
    ['1.240,50', null],
    ['12,34,5', null],
    ['no sé', null],
  ])('"%s"', (text, cents) => expect(fromMoneyField(text)).toBe(cents))
})
