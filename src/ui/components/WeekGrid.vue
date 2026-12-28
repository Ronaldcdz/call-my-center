<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { addDays, eachDay, startOfWeek, weekday } from '@/domain/dates'
import { payOf, STATUS_NAMES } from '@/domain/describe'
import { applyDraft } from '@/domain/edit'
import {
  dateRange,
  dayNumber,
  duration,
  fullDate,
  hourLabel,
  monthName,
  rdOf,
  SHORT_WEEKDAYS,
  timeRange,
} from '@/domain/format'
import { blocksOf, hoursAround, type Block } from '@/domain/timeline'
import { useDayActions } from '../actions'
import { KIND_BG } from '../colors'
import { openDrafts } from '../draft'
import { contextOf, dayOf, useHours } from '../hours'
import { useView } from '../view'
import AppIcon from './AppIcon.vue'

/** The whole week on a computer, with what is being written shown in its place. */
const SCALE = 1.16

const { date, goToDay } = useView()
const { openBlock, openEntry } = useDayActions()
const { today } = useHours()

const from = computed(() => startOfWeek(date.value))
const days = computed(() =>
  eachDay(from.value, addDays(from.value, 6)).map((day) => {
    const view = dayOf(day)
    const writing = openDrafts.value.find((open) => open.date === day)?.draft ?? null
    const context = { ...contextOf(day), newId: () => 'draft' }
    const preview = writing && applyDraft(view.state, writing, context)
    const state = preview?.ok ? preview.state : view.state
    const { terms } = context
    const blocks = blocksOf(state, payOf(state, terms), view.usual, view.holiday !== null)
    const written = writing?.id ?? 'draft'
    return {
      ...view,
      on: day === date.value,
      name: SHORT_WEEKDAYS[weekday(day)]!,
      short: view.status === 'written' ? rdOf(view.pay!.net) : STATUS_NAMES[view.status],
      blocks: blocks.map((block) => ({
        ...block,
        writing:
          writing !== null &&
          (block.entry?.id === written || (block.kind === 'upvto' && writing.kind === 'upvto')),
      })),
      notes: state.entries
        .filter(({ note }) => note)
        .map((note) => ({ ...note, writing: writing !== null && note.id === written })),
    }
  }),
)

const columns = computed(
  () =>
    `50px ${days.value.map(({ blocks }) => (blocks.length ? 'minmax(0,1fr)' : '62px')).join(' ')}`,
)
const range = computed(() =>
  hoursAround(
    days.value.flatMap(({ blocks, notes }) => [...blocks, ...notes]),
    { start: 540, end: 1080 },
  ),
)
const hours = computed(() =>
  Array.from({ length: (range.value.end - range.value.start) / 60 + 1 }, (_, i) => ({
    label: hourLabel(range.value.start + i * 60),
    top: i * 60 * SCALE,
  })),
)
const height = computed(() => (range.value.end - range.value.start) * SCALE + 16)
const place = (block: Block) => ({
  top: `${7 + (block.start - range.value.start) * SCALE}px`,
  height: `${(block.end - block.start) * SCALE - 2}px`,
})
const noteTop = (start: number, blocks: Block[]) =>
  `${10 + (start - range.value.start) * SCALE + (blocks.some((block) => block.start === start) ? 36 : 0)}px`
const small = (block: Block) => (block.end - block.start) * SCALE - 2 < 34

const header = ref<HTMLElement>()
/** With the arrows, the day changes without going through every block with the tab key. */
async function moveDay(step: number) {
  await goToDay(addDays(date.value, step))
  await nextTick()
  header.value?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus()
}
</script>

<template>
  <div class="flex min-w-0 flex-col pt-3.5 pr-4.5 pb-6 pl-3.5">
    <div class="flex items-center justify-between pl-2.5">
      <h1 class="text-2xl">{{ dateRange({ from, to: addDays(from, 6) }) }}</h1>
      <div class="flex items-center gap-1">
        <button
          v-if="date !== today"
          type="button"
          class="link mr-3 min-h-11"
          @click="goToDay(today)"
        >
          Volver a hoy
        </button>
        <button
          type="button"
          aria-label="Semana anterior"
          class="icon-button"
          @click="goToDay(addDays(date, -7))"
        >
          <AppIcon name="left" :weight="2.6" />
        </button>
        <button
          type="button"
          aria-label="Semana siguiente"
          class="icon-button"
          @click="goToDay(addDays(date, 7))"
        >
          <AppIcon name="right" :weight="2.6" />
        </button>
      </div>
    </div>

    <div
      ref="header"
      role="group"
      aria-label="Días de la semana"
      class="grid gap-x-1 pt-1.5"
      :style="{ gridTemplateColumns: columns }"
      @keydown.left.prevent="moveDay(-1)"
      @keydown.right.prevent="moveDay(1)"
    >
      <span />
      <button
        v-for="day in days"
        :key="day.date"
        type="button"
        :aria-pressed="day.on"
        class="flex flex-col items-center gap-[3px] rounded-t-[10px] py-1.5 text-sm font-medium aria-pressed:bg-haze"
        @click="goToDay(day.date)"
      >
        <span class="flex items-center gap-[3px]">
          {{ day.name }}
          <span
            class="flex h-7.5 min-w-7.25 items-center justify-center rounded-full text-base font-semibold"
            :class="[
              day.on ? 'bg-plum-900 text-white' : '',
              day.date === today && !day.on ? 'underline decoration-2 underline-offset-4' : '',
            ]"
          >
            {{ dayNumber(day.date) }}
          </span>
          <span class="sr-only">de {{ monthName(day.date) }},</span>
        </span>
        <span class="font-semibold" :class="day.status === 'written' ? '' : 'text-soft'">
          {{ day.short }}
        </span>
      </button>
    </div>

    <div class="relative shrink-0" :style="{ height: `${height}px` }">
      <div
        v-for="hour in hours"
        :key="hour.top"
        aria-hidden="true"
        class="absolute inset-x-0 flex items-center gap-1.5"
        :style="{ top: `${hour.top}px` }"
      >
        <span class="w-11 text-right text-[13px] leading-[14px] text-soft">{{ hour.label }}</span>
        <span class="h-px flex-1 bg-line" />
      </div>
      <div class="absolute inset-0 grid gap-x-1" :style="{ gridTemplateColumns: columns }">
        <span />
        <div
          v-for="day in days"
          :key="day.date"
          class="relative rounded-b-[10px]"
          :class="day.on ? 'bg-haze' : day.blocks.length ? '' : 'bg-mauve-50'"
        >
          <button
            v-for="block in day.blocks"
            :key="block.key"
            type="button"
            class="absolute inset-x-[3px] flex flex-col overflow-hidden rounded-md text-left text-[13px] leading-4 font-medium focus-visible:z-10"
            :class="[
              KIND_BG[block.kind],
              small(block) ? 'px-[7px]' : 'px-[7px] py-1.5',
              block.writing ? 'z-10 ring-2 ring-plum-900' : '',
            ]"
            :style="place(block)"
            @click="openBlock(day.date, block)"
          >
            <span class="sr-only">{{ fullDate(day.date) }}:</span>
            <strong>{{ block.name }}</strong>
            <span v-if="small(block)" class="sr-only">{{ timeRange(block) }}</span>
            <template v-else>
              <span>{{ timeRange(block) }}</span>
              <span v-if="block.overMinutes" class="font-semibold text-wine">
                {{ duration(block.overMinutes) }} de más
              </span>
            </template>
          </button>
          <button
            v-for="note in day.notes"
            :key="`note-${note.id}`"
            type="button"
            class="absolute inset-x-1.5 rounded-[5px] bg-white px-1.5 py-[5px] text-left text-[13px] leading-4 break-words focus-visible:z-10"
            :class="note.writing ? 'z-10 ring-2 ring-plum-900' : ''"
            :style="{ top: noteTop(note.start, day.blocks) }"
            @click="openEntry(day.date, note.id)"
          >
            <span class="sr-only">{{ fullDate(day.date) }}: nota, {{ timeRange(note) }}.</span>
            <span class="line-clamp-4">{{ note.note }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
