import { describe, expect, it } from 'vitest'
import { dayLine, dayRows, dayStory, describeEffect, paidHours, statusOf } from '@/domain/describe'
import {
  applyDraft,
  removeFromDay,
  replacedBy,
  setHoliday,
  workOrdinaryDay,
  type DayState,
  type Draft,
} from '@/domain/edit'
import {
  at,
  contextFor,
  designFortnight,
  draft,
  nothing,
  payFor,
  secondBreak,
  settings,
  usualLunch,
  write,
} from './fixtures'

const date = '2026-12-17'
const context = contextFor(date)
const saturday = contextFor('2026-12-19')
const worked = write(context, [draft('dispo')])
const problem = (state: DayState, next: Draft, own = context) => {
  const result = applyDraft(state, next, own)
  return result.ok ? null : result.problem
}
const kinds = (state: DayState) => state.entries.map(({ kind }) => kind)

describe('anotar en un día', () => {
  it('lo primero que se anota en un día agendado trae el turno y las pausas de siempre', () => {
    const state = write(context, [draft('meeting', '15:00', '15:30')])
    expect(state.day).toMatchObject({ start: 540, end: 1080, scheduled: true })
    expect(kinds(state)).toEqual(['break', 'lunch', 'meeting', 'break'])
  })

  it('una nota sola no da el día por trabajado', () => {
    const state = write(context, [draft('note', '10:00', '11:00', { note: ' Hola ' })])
    expect(state.day).toBeNull()
    expect(state.entries[0]!.note).toBe('Hola')
    expect(problem(nothing, draft('note', '10:00', '11:00'))).toMatch(/Escribe la nota/)
  })

  it('el break real toma el lugar del que la app supuso', () => {
    const usual = replacedBy('break', worked)!
    expect(usual.start).toBe(690)
    const state = write(context, [draft('break', '11:40', '12:00', { id: usual.id })], worked)
    expect(state.entries.filter(({ kind }) => kind === 'break')).toHaveLength(2)
    expect(replacedBy('break', state)!.start).toBe(960)
    expect(replacedBy('meeting', state)).toBeUndefined()
    expect(replacedBy('break', worked, 960)!.id).toBe(secondBreak(date).id)
  })

  it('mueve las pausas supuestas para no cruzarse con lo que sí pasó', () => {
    const state = write(context, [draft('meeting', '16:00', '16:30')])
    // To the closest free spot: right before the meeting.
    const moved = state.entries.find(({ id }) => id === secondBreak(date).id)
    expect(moved).toMatchObject({ start: 945, end: 960, assumed: true })
    expect(payFor(context, state).paidMinutes).toBe(480)
  })

  it('rechaza lo que se cruza con algo ya anotado', () => {
    const state = write(context, [draft('lunch', '13:00', '14:00', usualLunch(date))])
    expect(problem(state, draft('meeting', '13:30', '14:30'))).toBe(
      'Esa hora se cruza con tu lunch de 1:00 a 2:00.',
    )
    expect(problem(state, draft('extra', '17:00', '19:00'))).toMatch(/ya están en tu turno/)
  })

  it('rechaza pausas fuera del turno o en un día sin horas', () => {
    expect(problem(nothing, draft('break', '18:00', '18:15'))).toMatch(/fuera de tu turno/)
    expect(problem(nothing, draft('break', '10:00', '10:15'), saturday)).toMatch(/Primero anota/)
    expect(problem(nothing, draft('dispo'), saturday)).toMatch(/Primero anota/)
    expect(problem(nothing, draft('vto', '10:00', '11:00'), saturday)).toMatch(/no tiene turno/)
    expect(problem(worked, draft('dispo', '9:00', '10:00', { dispo: Number.NaN }))).toMatch(
      /minutos/,
    )
  })

  it('con UPVTO no se anota nada más hasta quitarlo', () => {
    const state = write(context, [draft('upvto', '9:00', '18:00', { note: 'Me fui temprano' })])
    expect(kinds(state)).toEqual(['note'])
    expect(problem(state, draft('break', '10:00', '10:15'))).toMatch(/UPVTO/)
  })

  it('las vacaciones de todo el día quitan el turno, y no borran un día trabajado', () => {
    const state = write(context, [draft('vacation')])
    expect(state.day).toMatchObject({ start: null, end: null })
    expect(kinds(state)).toEqual(['vacation'])
    const busy = write(context, [draft('lunch', '13:30', '14:40', usualLunch(date))])
    expect(problem(busy, draft('vacation'))).toMatch(/ya tiene horas trabajadas/)
  })

  it('al cambiar el turno, las pausas supuestas se mueven y las anotadas se quedan', () => {
    const state = write(context, [
      draft('lunch', '13:00', '14:00', usualLunch(date)),
      draft('shift', '8:00', '17:00'),
    ])
    expect(state.entries.map(({ start }) => start)).toEqual([630, 780, 900])
    expect(problem(state, draft('shift', '8:00', '13:30'))).toMatch(
      /Tu lunch .* fuera de ese turno/,
    )
    expect(problem(state, draft('shift', '8:00', '7:00'))).toMatch(/16 horas/)
  })
})

describe('quitar', () => {
  it('quitar un break deja el resto igual', () => {
    const state = removeFromDay(worked, secondBreak(date).id)
    expect(kinds(state)).toEqual(['break', 'lunch'])
    expect(state.day).not.toBeNull()
  })

  it('quitar la única hora extra deja el sábado libre, sin pausas sueltas', () => {
    const state = write(saturday, [
      draft('extra', '9:00', '18:00', { double: true }),
      draft('break', '13:30', '13:45'),
    ])
    // The break takes the usual time of the lunch, which moves.
    expect(state.entries.find(({ kind }) => kind === 'lunch')).toMatchObject({ start: 825 })
    const extra = state.entries.find(({ kind }) => kind === 'extra')!
    expect(removeFromDay(state, extra.id)).toEqual(nothing)
  })

  it('borrar el día conserva las notas', () => {
    const state = write(context, [draft('note', '10:00', '11:00', { note: 'Hola' })], worked)
    expect(kinds(removeFromDay(state, 'day'))).toEqual(['note'])
    expect(removeFromDay(worked, 'dispo').day!.dispo).toBeNull()
  })
})

describe('feriados', () => {
  it('se marca, se trabaja y se desmarca sin perder las horas', () => {
    const off = setHoliday(nothing, true, context)
    expect(dayStory(off, payFor(context, off))).toBe('Feriado sin trabajar')
    expect(setHoliday(off, false, context).day).toBeNull()
    const on = workOrdinaryDay(off, context)
    expect(dayStory(on, payFor(context, on))).toBe('Feriado trabajado')
    const normal = setHoliday(on, false, context)
    expect(payFor(context, normal).minutes.regular).toBe(480)
    expect(setHoliday(nothing, false, context)).toEqual(nothing)
  })
})

describe('textos', () => {
  it('cuenta cada día de la quincena del diseño como en el diseño', () => {
    const { days } = designFortnight()
    expect(days.map(({ state, pay }) => dayStory(state, pay))).toEqual([
      'Extra al doble',
      'Día normal',
      'Break de más, sin descuento',
      'VTO de 1 h',
      'Día normal',
      'Vacaciones',
      'Día normal',
      'Meeting de 30 min',
      'De más en lunch',
      'De más en lunch y dispo',
    ])
    expect(
      days
        .map(({ state, pay }) => dayLine(state, pay))
        .map(({ text, over }) => (over ? `${text} | ${over}` : text)),
    ).toEqual([
      'Extra al doble, 4 h',
      '8 h',
      '8 h, con 5 min de más de break',
      '7 h, con 1 h de VTO',
      '8 h',
      'Vacaciones, 8 h',
      '8 h',
      '8 h, con meeting',
      '7 h 50 min | 10 min de más en lunch',
      '7 h 45 min | 15 min de más en lunch y dispo',
    ])
  })

  it('desglosa el jueves 17 como en el diseño', () => {
    const { state, pay } = designFortnight().days.at(-1)!
    expect(paidHours(state, pay)).toBe('7 h 45 min pagados')
    expect(
      dayRows(state, pay).map(({ name, detail, effect, bad }) => [name, detail, effect, bad]),
    ).toEqual([
      ['Lunch', '70 de 60 min', '−RD$40', true],
      ['Breaks', '30 de 30 min', 'Sin tiempo de más', false],
      ['Dispo', '25 de 20 min', '−RD$20', true],
    ])
  })

  const effect = (state: DayState, next: Draft, own = context) => {
    const { title, why } = describeEffect(state, next, own)
    return `${title}. ${why}`
  }

  it('dice el lunch que se resta de un sábado largo', () => {
    expect(effect(nothing, draft('extra', '10:00', '18:00', { double: true }), saturday)).toBe(
      'Se suman RD$3,360. 8 h a RD$480 la hora, menos 1 h de lunch.',
    )
  })

  it.each([
    [
      draft('break', '16:00', '16:20', secondBreak(date)),
      'No cambia tu pago. 5 min de más. Te tocan 30 min de break en el día. No se descuenta, pero puede afectar tu attendance.',
    ],
    [
      draft('break', '16:00', '16:15', secondBreak(date)),
      'No se resta nada. Usaste 30 de 30 min de break en el día.',
    ],
    [
      draft('lunch', '13:30', '14:40', usualLunch(date)),
      'Se restan RD$40. 10 min de más. Te tocan 60 min de lunch.',
    ],
    [
      draft('lunch', '13:30', '14:15', usualLunch(date)),
      'Se suman RD$60. Tomaste 45 de 60 min de lunch. El resto se te paga.',
    ],
    [
      draft('dispo', '9:00', '18:00', { dispo: 25 }),
      'Se restan RD$20. 5 min de más. Te tocan 20 min de dispo.',
    ],
    [draft('meeting', '15:00', '15:30'), 'Se paga normal. 30 min. Se suma a tus meetings del mes.'],
    [draft('vto', '11:00', '12:00'), 'Se restan RD$240. El VTO no se paga: 1 h.'],
    [draft('upvto'), 'Se restan RD$1,920. Las 8 h del día quedan sin pago.'],
    [
      draft('note', '10:00', '11:00', { note: 'x' }),
      'No cambia tu pago. La verás en esa hora del día.',
    ],
    [draft('extra', '18:00', '20:00'), 'Se suman RD$480. 2 h a RD$240 la hora.'],
    [draft('vacation'), 'Se suman RD$1,920. 8 h a RD$240 la hora.'],
    [draft('vacation', '9:00', '13:00'), 'No cambia tu pago. 4 h de tu turno pasan a vacaciones.'],
    [draft('shift', '9:00', '17:00'), 'Ese día paga RD$1,680. 7 h pagadas, de 9:00 a 5:00.'],
    [
      draft('extra', '10:00', '12:00'),
      'No se puede guardar así. Esas horas ya están en tu turno, de 9:00 a 6:00.',
    ],
  ])('dice el efecto antes de guardar %#', (next, text) => {
    expect(effect(nothing, next)).toBe(text)
  })

  it('al cambiar un VTO compara contra el día sin ese VTO', () => {
    const state = write(context, [draft('vto', '17:00', '18:00', { id: 'v' })])
    expect(effect(state, draft('vto', '16:15', '18:00', { id: 'v' }))).toBe(
      'Se restan RD$420. El VTO no se paga: 1 h 45 min.',
    )
  })

  it('el turno se puede cambiar aunque haya un break dentro de una hora extra', () => {
    const state = write(context, [
      draft('extra', '18:00', '22:00'),
      { ...draft('break', '20:00', '20:15'), id: 'extra-break' },
    ])
    expect(write(context, [draft('shift', '9:30', '18:00')], state).day?.start).toBe(at('9:30'))
  })

  it('al cambiar el turno, el lunch de siempre busca otro hueco en vez de perderse', () => {
    const state = write(context, [draft('meeting', '13:30', '14:00')])
    const shorter = write(context, [draft('shift', '9:00', '17:30')], state)
    expect(kinds(shorter)).toContain('lunch')
    expect(payFor(context, shorter).paidMinutes).toBe(7.5 * 60)
  })

  it('no deja un break suelto al acortar la hora extra', () => {
    const state = write(context, [
      { ...draft('extra', '18:00', '22:00'), id: 'late' },
      { ...draft('break', '20:00', '20:15'), id: 'extra-break' },
    ])
    expect(problem(state, { ...draft('extra', '18:00', '19:00'), id: 'late' })).toBe(
      'Tu break de 8:00 a 8:15 queda fuera de esa hora extra. Cámbialo primero.',
    )
  })

  it('marcar feriado también paga doble la extra que ya estaba', () => {
    const state = write(context, [draft('extra', '18:00', '20:00')])
    const holiday = setHoliday(state, true, context)
    expect(payFor(context, holiday).net).toBe(10 * 480_00 * 60)
    expect(payFor(context, setHoliday(holiday, false, context)).net).toBe(10 * 240_00 * 60)
  })

  it('un feriado en un día libre no suma si no se trabajó', () => {
    const saturday = contextFor('2026-12-19')
    const state = setHoliday(nothing, true, saturday)
    const pay = payFor(saturday, state)
    expect(pay.net).toBe(0)
    expect(dayStory(state, pay)).toBe('Feriado en día libre')
  })

  it('avisa cuando trabajar menos deja menos dispo', () => {
    const state = write(context, [draft('dispo', '9:00', '18:00', { dispo: 20 })])
    expect(effect(state, draft('vto', '17:00', '18:00'))).toBe(
      'Se restan RD$248. El VTO no se paga: 1 h. Con esas horas te tocan 18 min de dispo.',
    )
  })

  it('sabe si un día está libre, por trabajar o sin anotar', () => {
    const status = (day: string) => statusOf(nothing, day, '2026-12-17', settings)
    expect(['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'].map(status)).toEqual([
      'missing',
      'ahead',
      'ahead',
      'off',
    ])
  })
})
