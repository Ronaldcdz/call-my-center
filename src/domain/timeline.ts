import type { DayState } from './edit'
import { KIND_NAMES } from './edit'
import type { DayPay } from './pay'
import { shiftOf } from './pay'
import type { Entry, EntryKind, Range } from './types'

export type BlockKind = Exclude<EntryKind, 'note'> | 'work' | 'plan' | 'upvto' | 'holiday'

export interface Block extends Range {
  key: string
  kind: BlockKind
  name: string
  /** What the block stands for, when it is something written down. */
  entry?: Entry
  overMinutes: number
}

/** What is drawn on top when two things share the same time. */
const ORDER: EntryKind[] = ['vto', 'break', 'lunch', 'meeting', 'vacation', 'extra']

/**
 * The day cut into blocks that never overlap, with calls filling whatever is left of the shift.
 * `usual` is the shift of a day nobody has written down yet, or null when it is a day off;
 * `holiday`, whether that day is a public holiday.
 */
export function blocksOf(
  state: DayState,
  pay: DayPay | null,
  usual: Range | null,
  holiday = false,
): Block[] {
  const { day, entries } = state
  const whole = (kind: BlockKind, name: string): Block[] =>
    usual ? [{ ...usual, key: kind, kind, name, overMinutes: 0 }] : []
  if (!day) return holiday ? whole('holiday', 'Feriado') : whole('plan', 'Turno')
  if (day.upvto) return whole('upvto', 'UPVTO')

  const shift = shiftOf(day)
  const things = entries
    .filter((entry) => entry.kind !== 'note')
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  if (day.holiday && !shift && things.length === 0) return whole('holiday', 'Feriado')

  const layers = [
    ...things.map((entry) => ({ range: entry as Range, entry })),
    ...(shift ? [{ range: shift, entry: undefined }] : []),
  ]
  const cuts = [...new Set(layers.flatMap(({ range }) => [range.start, range.end]))].sort(
    (a, b) => a - b,
  )
  const lastBreak = entries.filter(({ kind }) => kind === 'break').at(-1)
  const blocks: Block[] = []
  for (const [i, start] of cuts.entries()) {
    const end = cuts[i + 1]
    if (end === undefined) break
    const top = layers.find(({ range }) => range.start <= start && end <= range.end)
    if (!top) continue
    const previous = blocks.at(-1)
    if (previous && previous.end === start && previous.entry === top.entry) {
      previous.end = end
      continue
    }
    const { entry } = top
    const over =
      entry?.kind === 'lunch'
        ? pay?.lunch.over
        : entry && entry === lastBreak
          ? pay?.breaks.over
          : 0
    blocks.push({
      start,
      end,
      key: `${entry?.id ?? 'work'}-${start}`,
      kind: (entry?.kind as BlockKind | undefined) ?? 'work',
      name: entry ? KIND_NAMES[entry.kind] : 'Llamadas',
      entry,
      overMinutes: over ?? 0,
    })
  }
  return blocks
}

/** Whole hours that fit every block, so nothing outside the shift is left out. */
export function hoursAround(ranges: Range[], fallback: Range): Range {
  const all = ranges.length ? ranges : [fallback]
  return {
    start: Math.floor(Math.min(...all.map(({ start }) => start)) / 60) * 60,
    end: Math.ceil(Math.max(...all.map(({ end }) => end)) / 60) * 60,
  }
}
