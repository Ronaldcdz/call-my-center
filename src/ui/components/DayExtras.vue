<script setup lang="ts">
import { timeRange } from '@/domain/format'
import { useDayActions } from '../actions'
import { useHours, type DayView } from '../hours'

/** What only some days need: writing down the whole shift at once, changing it, or a holiday. */
defineProps<{ view: DayView }>()

const { today } = useHours()
const { workDay, toggleHoliday, openKind } = useDayActions()
</script>

<template>
  <div class="flex flex-col gap-3">
    <template v-if="view.holiday && !view.state.day">
      <p>
        <strong>Es feriado: {{ view.holiday }}.</strong>
        {{
          view.usual
            ? 'Si no trabajas, se paga como un día normal; si trabajas, doble.'
            : 'Si trabajas, se paga doble.'
        }}
      </p>
      <template v-if="view.usual">
        <button type="button" class="pill pill-line w-full" @click="toggleHoliday(view.date, true)">
          No trabajo este feriado
        </button>
        <button
          v-if="view.date <= today"
          type="button"
          class="pill pill-line w-full"
          @click="workDay(view.date)"
        >
          Trabajé este feriado
        </button>
      </template>
    </template>
    <template v-else-if="view.usual && !view.state.day && view.date <= today">
      <button type="button" class="pill pill-line w-full" @click="workDay(view.date)">
        Anotar mi turno
      </button>
      <p class="-mt-1 text-sm text-soft">
        De {{ timeRange(view.usual) }}, con tus pausas de siempre. Luego cambias lo que fue
        distinto.
      </p>
    </template>
    <button
      v-else-if="
        view.usual &&
        view.state.day?.holiday &&
        view.state.day.start === null &&
        view.state.entries.every(({ kind }) => kind === 'note')
      "
      type="button"
      class="pill pill-line w-full"
      @click="workDay(view.date)"
    >
      Trabajé este feriado
    </button>

    <div
      v-if="view.state.day || !view.holiday"
      class="flex items-center justify-between gap-3 border-t border-line pt-2"
    >
      <label for="feriado" class="cursor-pointer">
        <span class="block font-semibold">Es feriado</span>
        <span class="block text-sm text-soft">
          {{ view.holiday ? `${view.holiday}. ` : '' }}Si trabajas, se paga doble.
        </span>
      </label>
      <USwitch
        id="feriado"
        :model-value="view.state.day?.holiday ?? false"
        :disabled="view.state.day?.upvto"
        :ui="{
          base: 'h-8 w-13 border-2 border-soft data-[state=unchecked]:bg-white data-[state=checked]:border-plum-900',
          thumb:
            'size-5 shadow-none data-[state=unchecked]:translate-x-0.5 data-[state=checked]:translate-x-5.5 data-[state=unchecked]:bg-soft data-[state=checked]:bg-white',
        }"
        @update:model-value="toggleHoliday(view.date, $event)"
      />
    </div>
    <button
      v-if="view.state.day && view.state.day.start !== null"
      type="button"
      class="link min-h-11 self-start text-sm"
      @click="openKind(view.date, 'shift')"
    >
      Cambiar o borrar el turno
    </button>
  </div>
</template>
