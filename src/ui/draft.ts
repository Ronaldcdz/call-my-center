import { ref } from 'vue'
import type { Draft } from '@/domain/edit'
import type { IsoDate } from '@/domain/types'

/** What is being written in the form right now, so the week can show it before it is saved. */
export const openDraft = ref<{ date: IsoDate; draft: Draft } | null>(null)

const KEY = 'draft'

/** Kept while the tab is open: updating the app or reloading does not lose what was typed. */
export function keepDraft(path: string, draft: Draft) {
  sessionStorage.setItem(KEY, JSON.stringify({ path, draft }))
}

export function keptDraft(path: string): Draft | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as {
      path: string
      draft: Draft
    } | null
    return kept?.path === path ? kept.draft : null
  } catch {
    return null
  }
}

export const forgetDraft = () => sessionStorage.removeItem(KEY)
