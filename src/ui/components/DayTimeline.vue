<script setup lang="ts">
import { computed } from 'vue'
import { duration, hourLabel, rdOf, timeRange } from '@/domain/format'
import { blocksOf, hoursAround, type Block } from '@/domain/timeline'
import { useDayActions } from '../actions'
import { KIND_BG } from '../colors'
import type { DayView } from '../hours'

/** One day on a phone, from top to bottom. */
const SCALE = 1.2

const props = defineProps<{ view: DayView }>()
const { openBlock, openEntry } = useDayActions()

const blocks = computed(() =>
  blocksOf(props.view.state, props.view.pay, props.view.usual, props.view.holiday !== null),
)
const notes = computed(() => props.view.state.entries.filter(({ note }) => note))
const range = computed(() =>
  hoursAround([...blocks.value, ...notes.value], props.view.usual ?? { start: 540, end: 1080 }),
)
const hours = computed(() =>
  Array.from({ length: (range.value.end - range.value.start) / 60 + 1 }, (_, i) => ({
    label: hourLabel(range.value.start + i * 60),
    top: i * 60 * SCALE,
  })),
)
const top = (minute: number) => `${(minute - range.value.start) * SCALE}px`
const height = (block: Block) => `${(block.end - block.start) * SCALE}px`
const small = (block: Block) => block.end - block.start < 25
/** A note goes under the name of the block it falls on. */
const noteTop = (start: number) => {
  const under = blocks.value.some((block) => block.start === start)
  return `${(start - range.value.start) * SCALE + (under ? 28 : 0)}px`
}
</script>

<template>
  <div class="relative mr-4 ml-5" :style="{ height: `${hours.at(-1)!.top + 14}px` }">
    <div
      v-for="hour in hours"
      :key="hour.top"
      aria-hidden="true"
      class="absolute inset-x-0 flex items-center gap-2"
      :style="{ top: `${hour.top}px` }"
    >
      <span class="w-9.5 text-right text-[13px] leading-[14px] whitespace-nowrap text-soft">
        {{ hour.label }}
      </span>
      <span class="h-px flex-1 bg-line" />
    </div>
    <div class="absolute top-[7px] right-0 bottom-[7px] left-12">
      <button
        v-for="block in blocks"
        :key="block.key"
        type="button"
        class="absolute inset-x-0 flex flex-col items-start rounded-md px-2.5 text-left text-sm leading-4 focus-visible:z-10"
        :class="[
          KIND_BG[block.kind],
          block.kind === 'plan' ? '' : 'border-b-2 border-white',
          small(block) ? 'justify-center' : 'py-2',
        ]"
        :style="{ top: top(block.start), height: height(block) }"
        @click="openBlock(view.date, block)"
      >
        <span class="flex gap-2.5">
          <strong>{{ block.name }}</strong>
          <span class="whitespace-nowrap">{{ timeRange(block) }}</span>
        </span>
        <span v-if="block.overMinutes && !small(block)" class="mt-1.5 font-semibold text-wine">
          {{ duration(block.overMinutes) }} de más{{
            block.kind === 'break' ? '' : `: −${rdOf(block.overMinutes * view.pay!.overRate)}`
          }}
        </span>
      </button>
      <button
        v-for="note in notes"
        :key="`note-${note.id}`"
        type="button"
        class="absolute inset-x-2.5 rounded-md bg-white px-2.5 py-[7px] text-left text-sm leading-[18px] focus-visible:z-10"
        :style="{ top: noteTop(note.start) }"
        @click="openEntry(view.date, note.id)"
      >
        <span class="line-clamp-3"
          ><strong>Nota, {{ timeRange(note) }}.</strong> {{ note.note }}</span
        >
      </button>
    </div>
  </div>
</template>
