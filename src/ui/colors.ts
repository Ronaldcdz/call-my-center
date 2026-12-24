import type { DraftKind } from '@/domain/edit'
import type { BlockKind } from '@/domain/timeline'

/** Whole class names, because Tailwind only keeps the ones it can read in the code. */
export const KIND_BG: Record<DraftKind | BlockKind, string> = {
  work: 'bg-kind-work',
  shift: 'bg-kind-work',
  extra: 'bg-kind-extra',
  break: 'bg-kind-break',
  lunch: 'bg-kind-lunch',
  dispo: 'bg-kind-dispo',
  meeting: 'bg-kind-meeting',
  vto: 'bg-kind-vto',
  upvto: 'bg-kind-upvto',
  note: 'bg-kind-note',
  vacation: 'bg-kind-vacation',
  holiday: 'bg-kind-holiday',
  plan: 'bg-white border-2 border-dashed border-plum-400',
}
