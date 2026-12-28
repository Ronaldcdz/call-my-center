<script setup lang="ts">
import { computed } from 'vue'
import { dayRows, paidHours, STATUS_NAMES } from '@/domain/describe'
import { KIND_NAMES } from '@/domain/edit'
import { fullDate, rdOf, timeRange } from '@/domain/format'
import { useDayActions } from '../actions'
import type { DayView } from '../hours'
import DayExtras from './DayExtras.vue'

const props = defineProps<{ view: DayView }>()
const { openForm, openEntry, openKind } = useDayActions()

const rows = computed(() => (props.view.pay ? dayRows(props.view.state, props.view.pay) : []))
const notes = computed(() => props.view.state.entries.filter(({ note }) => note))
const headline = computed(() =>
  props.view.status === 'written' ? rdOf(props.view.pay!.net) : STATUS_NAMES[props.view.status],
)
const detail = computed(() => {
  const { status, state, pay, usual } = props.view
  if (status === 'written') return paidHours(state, pay!)
  if (status === 'off') return 'Este día no te toca trabajar.'
  if (status === 'holiday') return props.view.holiday
  return `Turno de ${timeRange(usual!)}`
})
</script>

<template>
  <div class="flex min-h-full flex-col px-5.5 pt-5 pb-5.5">
    <h2 class="text-lg">{{ fullDate(view.date) }}</h2>
    <div
      class="mt-3.5 text-[40px] leading-[1.1] font-semibold tracking-tight"
      data-testid="day-pay"
    >
      {{ headline }}
    </div>
    <div class="text-soft">{{ detail }}</div>

    <ul v-if="rows.length" class="mt-4.5">
      <li v-for="(row, i) in rows" :key="i" class="border-t border-line">
        <button
          type="button"
          class="flex w-full justify-between gap-3 py-[11px] text-left hover:bg-mauve-50"
          @click="
            'id' in row.open ? openEntry(view.date, row.open.id) : openKind(view.date, 'dispo')
          "
        >
          <span>
            <span class="block font-semibold">{{ row.name }}</span>
            <span class="block text-sm text-soft">{{ row.detail }}</span>
          </span>
          <span
            class="text-right text-sm font-semibold"
            :class="row.bad ? 'text-wine' : 'text-soft'"
          >
            {{ row.effect }}
          </span>
        </button>
      </li>
    </ul>

    <button
      v-for="note in notes"
      :key="note.id"
      type="button"
      class="mt-2.5 rounded-[10px] bg-haze px-3.5 py-3 text-left"
      @click="openEntry(view.date, note.id)"
    >
      <span class="block text-sm font-semibold">
        {{ KIND_NAMES[note.kind] }}, {{ timeRange(note) }}
      </span>
      <span class="block break-words whitespace-pre-line">{{ note.note }}</span>
    </button>

    <DayExtras :view="view" class="mt-5" />
    <div class="mt-auto pt-6">
      <button type="button" class="pill pill-main w-full" @click="openForm(view.date)">
        Agregar a este día
      </button>
    </div>
  </div>
</template>
