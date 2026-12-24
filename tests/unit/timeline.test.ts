import { describe, expect, it } from 'vitest'
import { payOf } from '@/domain/describe'
import { defaultDraft, draftOf } from '@/domain/defaults'
import type { DayState, DraftKind } from '@/domain/edit'
import { timeRange } from '@/domain/format'
import { blocksOf, hoursAround } from '@/domain/timeline'
import { contextFor, draft, nothing, secondBreak, terms, usualLunch, write } from './fixtures'

const date = '2026-12-17'
const context = contextFor(date)
const usual = { start: 540, end: 1080 }
const drawn = (state: DayState) =>
  blocksOf(state, payOf(state, terms), usual).map(
    (block) =>
      `${block.name} ${timeRange(block)}${block.overMinutes ? ` +${block.overMinutes}` : ''}`,
  )

describe('la línea de tiempo', () => {
  it('llena con llamadas lo que queda del turno', () => {
    const state = write(context, [
      draft('lunch', '13:30', '14:40', usualLunch(date)),
      draft('break', '16:00', '16:20', secondBreak(date)),
      draft('note', '10:00', '11:00', { note: 'Una llamada' }),
    ])
    expect(drawn(state)).toEqual([
      'Llamadas 9:00 a 11:30',
      'Break 11:30 a 11:45',
      'Llamadas 11:45 a 1:30',
      'Lunch 1:30 a 2:40 +10',
      'Llamadas 2:40 a 4:00',
      'Break 4:00 a 4:20 +5',
      'Llamadas 4:20 a 6:00',
    ])
  })

  it('un VTO tapa las pausas que quedan dentro', () => {
    expect(drawn(write(context, [draft('vto', '15:00', '18:00')])).at(-1)).toBe('VTO 3:00 a 6:00')
  })

  it('los días enteros son un solo bloque', () => {
    expect(drawn(nothing)).toEqual(['Turno 9:00 a 6:00'])
    expect(drawn(write(context, [draft('upvto')]))).toEqual(['UPVTO 9:00 a 6:00'])
    expect(drawn(write(context, [draft('vacation')]))).toEqual(['Vacaciones 9:00 a 6:00'])
    expect(blocksOf(nothing, null, null)).toEqual([])
  })

  it('abre las horas que hagan falta', () => {
    expect(hoursAround([], usual)).toEqual(usual)
    expect(hoursAround([usual, { start: 1080, end: 1210 }], usual)).toEqual({
      start: 540,
      end: 1260,
    })
  })
})

describe('lo que propone el formulario', () => {
  const proposed = (kind: DraftKind, state = nothing, on = context) => {
    const { start, end } = defaultDraft(kind, state, on)
    return timeRange({ start, end })
  }

  it.each([
    ['break', '11:30 a 11:45'],
    ['lunch', '1:30 a 2:30'],
    ['meeting', '3:00 a 3:30'],
    ['extra', '6:00 a 8:00'],
    ['vacation', '9:00 a 6:00'],
  ] as const)('%s', (kind, range) => expect(proposed(kind)).toBe(range))

  it('en un día libre propone extra al doble', () => {
    const saturday = contextFor('2026-12-19')
    expect(defaultDraft('extra', nothing, saturday)).toMatchObject({
      start: 540,
      end: 780,
      double: true,
    })
  })

  it('el lunch ya anotado se corrige, no se repite', () => {
    const state = write(context, [draft('lunch', '13:00', '14:00', usualLunch(date))])
    expect(defaultDraft('lunch', state, context)).toMatchObject({
      id: usualLunch(date).id,
      start: 780,
    })
    expect(draftOf('no-existe', state, context)).toBeNull()
  })
})
