<script setup lang="ts">
import { computed } from 'vue'
import { dayAndMonth, fromField, SHORT_WEEKDAYS, toField } from '@/domain/format'
import { nextTimeChange } from '@/domain/schedule'
import type { Settings } from '@/domain/types'
import { useHours } from '../hours'
import { useWide } from '../view'

const model = defineModel<Settings>({ required: true })
const wide = useWide()
const { today } = useHours()

type TimeField = 'winterStart' | 'winterEnd' | 'summerStart' | 'summerEnd'
const seasons = computed(() => [
  {
    name: wide.value ? 'Noviembre a marzo' : 'Nov. a marzo',
    full: 'de noviembre a marzo',
    start: 'winterStart' as TimeField,
    end: 'winterEnd' as TimeField,
  },
  {
    name: wide.value ? 'Marzo a noviembre' : 'Marzo a nov.',
    full: 'de marzo a noviembre',
    start: 'summerStart' as TimeField,
    end: 'summerEnd' as TimeField,
  },
])

function setTime(field: TimeField, event: Event) {
  const minute = fromField((event.target as HTMLInputElement).value)
  if (minute !== null) model.value = { ...model.value, [field]: minute }
}

function toggleDay(day: number) {
  const { weekdays } = model.value
  model.value = {
    ...model.value,
    weekdays: weekdays.includes(day)
      ? weekdays.filter((other) => other !== day)
      : [...weekdays, day].sort(),
  }
}
</script>

<template>
  <div>
    <div
      class="grid grid-cols-[96px_repeat(2,minmax(0,1fr))] items-center gap-2 pt-0.5 pb-2 lg:grid-cols-[minmax(0,1fr)_132px_132px]"
    >
      <span />
      <span aria-hidden="true" class="text-sm font-semibold">Entrada</span>
      <span aria-hidden="true" class="text-sm font-semibold">Salida</span>
      <template v-for="season in seasons" :key="season.start">
        <span>{{ season.name }}</span>
        <input
          type="time"
          class="field h-11! px-2!"
          :aria-label="`Entrada ${season.full}`"
          :value="toField(model[season.start])"
          @change="setTime(season.start, $event)"
        />
        <input
          type="time"
          class="field h-11! px-2!"
          :aria-label="`Salida ${season.full}`"
          :value="toField(model[season.end])"
          @change="setTime(season.end, $event)"
        />
      </template>
    </div>
    <p class="mb-4 text-sm text-soft">
      Cambia sola con la hora de Estados Unidos. Próxima vez:
      {{ dayAndMonth(nextTimeChange(today)) }}. Si tu horario no cambia, pon lo mismo en las dos.
    </p>
    <div id="agendados" class="mb-1.5 text-sm font-semibold">Días agendados</div>
    <div class="grid grid-cols-7 gap-1.5" role="group" aria-labelledby="agendados">
      <button
        v-for="(name, day) in SHORT_WEEKDAYS"
        :key="name"
        type="button"
        :aria-pressed="model.weekdays.includes(day)"
        class="min-h-11 rounded-[10px] border-2 border-plum-300 text-sm font-semibold text-soft aria-pressed:border-plum-900 aria-pressed:bg-plum-900 aria-pressed:text-white"
        @click="toggleDay(day)"
      >
        {{ name }}
      </button>
    </div>
  </div>
</template>
