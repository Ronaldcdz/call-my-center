import { useToast } from '@nuxt/ui/composables'
import { useRouter } from 'vue-router'
import type { DayChange } from '@/data/repo'
import type { DayState, DraftKind } from '@/domain/edit'
import { setHoliday, workOrdinaryDay } from '@/domain/edit'
import { toField } from '@/domain/format'
import type { Block } from '@/domain/timeline'
import type { IsoDate } from '@/domain/types'
import { contextOf, dayOf, useHours } from './hours'

export function useSay() {
  const toast = useToast()
  return (title: string, undo?: () => Promise<void>) =>
    toast.add({
      title,
      close: false,
      orientation: 'horizontal',
      duration: 8000,
      actions: undo
        ? [
            {
              label: 'Deshacer',
              variant: 'link',
              class: 'min-h-11 px-3 text-base font-bold text-pink-light underline hover:text-white',
              onClick: () => void undo(),
            },
          ]
        : undefined,
    })
}

/** What can be done to a day from anywhere it is shown. Every change can be undone. */
export function useDayActions() {
  const router = useRouter()
  const say = useSay()
  const { saveDays } = useHours()

  async function changeDays(changes: DayChange[], message: string) {
    say(message, await saveDays(changes))
  }
  const change = (date: IsoDate, state: DayState, message: string) =>
    changeDays([{ date, state }], message)

  const openForm = (date: IsoDate, query: Record<string, string> = {}) =>
    router.push({ name: 'add', query: { dia: date, ...query } })

  return {
    change,
    changeDays,
    openForm,
    openKind: (date: IsoDate, kind: DraftKind) => openForm(date, { tipo: kind }),
    openEntry: (date: IsoDate, id: string) => openForm(date, { id }),
    /** Touching a block opens what it is; touching calls writes a note about that time. */
    openBlock(date: IsoDate, block: Block) {
      if (block.entry) return openForm(date, { id: block.entry.id })
      if (block.kind === 'upvto') return openForm(date, { tipo: 'upvto' })
      if (block.kind === 'plan' || block.kind === 'holiday') return openForm(date)
      return openForm(date, {
        tipo: 'note',
        desde: toField(block.start),
        hasta: toField(block.end),
      })
    },
    workDay: (date: IsoDate) =>
      change(date, workOrdinaryDay(dayOf(date).state, contextOf(date)), 'Turno anotado'),
    toggleHoliday: (date: IsoDate, holiday: boolean) =>
      change(
        date,
        setHoliday(dayOf(date).state, holiday, contextOf(date)),
        holiday ? 'Marcado como feriado' : 'Ya no es feriado',
      ),
  }
}
