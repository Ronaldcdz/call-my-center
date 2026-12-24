import { describe, expect, it } from 'vitest'
import { rdOf } from '@/domain/format'
import { payForDay, termsOn } from '@/domain/pay'
import { setHoliday, workOrdinaryDay } from '@/domain/edit'
import {
  contextFor,
  designFortnight,
  draft,
  firstBreak,
  nothing,
  payFor,
  secondBreak,
  usualLunch,
  write,
} from './fixtures'

const date = '2026-12-17'
const context = contextFor(date)
const saturday = contextFor('2026-12-19')
const dispo = (minutes: number) => draft('dispo', '9:00', '18:00', { dispo: minutes })

describe('casos de pago, turno de 9 a 6 a RD$240 la hora', () => {
  const cases = [
    {
      name: 'día normal con dispo 20',
      state: write(context, [dispo(20)]),
      minutes: 480,
      gross: 1920,
      net: 1920,
    },
    {
      name: 'lunch 70 y dispo 25',
      state: write(context, [draft('lunch', '13:30', '14:40', usualLunch(date)), dispo(25)]),
      minutes: 465,
      gross: 1920,
      net: 1860,
    },
    {
      name: 'breaks de 15 y 20',
      state: write(context, [draft('break', '16:00', '16:20', secondBreak(date))]),
      minutes: 475,
      gross: 1920,
      net: 1900,
    },
    {
      name: 'breaks de 20 y 10',
      state: write(context, [
        draft('break', '11:30', '11:50', firstBreak(date)),
        draft('break', '16:00', '16:10', secondBreak(date)),
      ]),
      minutes: 480,
      gross: 1920,
      net: 1920,
    },
    {
      name: 'lunch de 45',
      state: write(context, [draft('lunch', '13:30', '14:15', usualLunch(date))]),
      minutes: 495,
      gross: 1980,
      net: 1980,
    },
    {
      name: 'feriado sin trabajar',
      state: setHoliday(nothing, true, context),
      minutes: 480,
      gross: 1920,
      net: 1920,
    },
    {
      name: 'VTO de 1 h',
      state: write(context, [draft('vto', '11:00', '12:00')]),
      minutes: 420,
      gross: 1680,
      net: 1680,
    },
    { name: 'UPVTO', state: write(context, [draft('upvto')]), minutes: 0, gross: 0, net: 0 },
    {
      name: 'vacaciones',
      state: write(context, [draft('vacation')]),
      minutes: 480,
      gross: 1920,
      net: 1920,
    },
    {
      name: '4 h en día no agendado',
      state: write(saturday, [draft('extra', '9:00', '13:00', { double: true })]),
      minutes: 240,
      gross: 1920,
      net: 1920,
      context: saturday,
    },
    {
      name: 'día normal más 2 h extra entre semana',
      state: write(context, [draft('extra', '18:00', '20:00')]),
      minutes: 600,
      gross: 2400,
      net: 2400,
    },
    {
      name: '8 h trabajadas en feriado',
      state: workOrdinaryDay(setHoliday(nothing, true, context), context),
      minutes: 480,
      gross: 3840,
      net: 3840,
    },
    {
      name: 'meeting de 30 min',
      state: write(context, [draft('meeting', '15:00', '15:30')]),
      minutes: 480,
      gross: 1920,
      net: 1920,
    },
  ]

  it.each(cases)('$name', ({ state, minutes, gross, net, context: own = context }) => {
    const pay = payFor(own, state)
    expect(pay.paidMinutes).toBe(minutes)
    expect(pay.gross).toBe(gross * 100 * 60)
    expect(pay.net).toBe(net * 100 * 60)
  })

  it('la quincena del diseño', () => {
    const { total } = designFortnight()
    expect(total.paidMinutes).toBe(74 * 60 + 30)
    expect(total.overMinutes).toBe(30)
    expect(rdOf(total.gross)).toBe('RD$18,960')
    expect(rdOf(total.net)).toBe('RD$18,840')
    expect(total.minutes).toMatchObject({ regular: 62 * 60 + 30, extraDouble: 240, vacation: 480 })
    expect(total).toMatchObject({ vtoMinutes: 60, meetings: 1, meetingMinutes: 30 })
  })
})

describe('detalles de las reglas', () => {
  it('tomar menos break o dispo no suma tiempo', () => {
    const state = write(context, [
      draft('break', '11:30', '11:35', firstBreak(date)),
      draft('break', '16:00', '16:05', secondBreak(date)),
      dispo(5),
    ])
    expect(payFor(context, state).paidMinutes).toBe(480)
  })

  it('un lunch corto no compensa un break largo', () => {
    const state = write(context, [
      draft('lunch', '13:30', '14:15', usualLunch(date)),
      draft('break', '16:00', '16:20', secondBreak(date)),
    ])
    const pay = payFor(context, state)
    expect(pay.paidMinutes).toBe(490)
    expect(pay.gross - pay.net).toBe(5 * 240_00)
  })

  it('la dispo es proporcional a lo trabajado y se redondea al minuto', () => {
    expect(payFor(context, write(context, [draft('vto', '17:00', '18:00')])).dispo.allowed).toBe(18)
    expect(payFor(context, write(context, [draft('vto', '16:00', '18:00')])).dispo.allowed).toBe(15)
    expect(payFor(context, write(context, [draft('extra', '18:00', '20:00')])).dispo.allowed).toBe(
      25,
    )
  })

  it('en un día doble, el tiempo de más se descuenta al doble', () => {
    const holiday = workOrdinaryDay(setHoliday(nothing, true, context), context)
    const pay = payFor(
      context,
      write(context, [draft('lunch', '13:30', '14:40', usualLunch(date))], holiday),
    )
    expect(pay.gross - pay.net).toBe(10 * 480_00)
  })

  it('un VTO sobre una pausa no la cobra dos veces', () => {
    const pay = payFor(context, write(context, [draft('vto', '13:30', '18:00')]))
    // From 9:00 to 1:30, with no lunch taken.
    expect(pay.paidMinutes).toBe(270)
    expect(pay.lunch.used).toBe(0)
  })

  it('el lunch dentro de un día extra no se paga', () => {
    const state = write(saturday, [
      draft('extra', '9:00', '18:00', { double: true }),
      draft('lunch', '13:00', '14:00'),
    ])
    expect(payFor(saturday, state).minutes.extraDouble).toBe(480)
  })

  it('media jornada de vacaciones deja el día en 8 horas', () => {
    const pay = payFor(context, write(context, [draft('vacation', '9:00', '13:00')]))
    expect(pay.minutes).toMatchObject({ vacation: 240, regular: 240 })
  })

  it('un turno que cruza medianoche se cuenta completo en el día en que empieza', () => {
    const night = contextFor(date, {
      settings: { ...contextFor(date).settings, winterStart: 1320, winterEnd: 420 },
    })
    const state = write(night, [draft('lunch', '2:30', '3:40', usualLunch(date))])
    expect(state.day).toMatchObject({ start: 1320, end: 1860 })
    expect(state.entries.find(({ kind }) => kind === 'lunch')).toMatchObject({
      start: 1590,
      end: 1660,
    })
    expect(payFor(night, state)).toMatchObject({ paidMinutes: 470, overMinutes: 10 })
  })

  it('un aumento vale desde su fecha y no cambia los días anteriores', () => {
    const versions = [
      { ...context.terms, from: '2027-07-01', hourly: 260_01 },
      { ...context.terms, from: '1970-01-01' },
    ]
    expect(termsOn('2027-06-30', versions)?.hourly).toBe(240_00)
    expect(termsOn('2027-07-01', versions)?.hourly).toBe(260_01)
    expect(termsOn('1969-01-01', versions)?.hourly).toBe(240_00)
    expect(termsOn(date, [])).toBeUndefined()
  })

  it('el tiempo de más nunca deja el pago por debajo de cero', () => {
    const { day, entries } = write(context, [dispo(1440)])
    expect(payForDay(day!, entries, context.terms)).toMatchObject({
      net: 0,
      gross: 1920_00 * 60,
    })
  })
})
