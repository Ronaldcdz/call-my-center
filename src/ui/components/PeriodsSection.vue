<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dateRange, dayAndMonth } from '@/domain/format'
import { nextPeriod, periodProblem, type FoundPeriod } from '@/domain/periods'
import type { Period } from '@/domain/types'
import { useSay } from '../actions'
import { useHours } from '../hours'
import { useWide } from '../view'
import PeriodFields from './PeriodFields.vue'

const wide = useWide()
const say = useSay()
const { periods, today, periodOf, savePeriod, removePeriod } = useHours()

const sorted = computed(() => [...periods.value].sort((a, b) => (a.from < b.from ? 1 : -1)))

/** The next one that is missing: the current one first, then the one after the last. */
function suggestion(): Period {
  const last = sorted.value[0]
  const { from, to, payDate }: FoundPeriod = last
    ? nextPeriod(last, periods.value)
    : periodOf(today.value)
  return { from, to, payDate }
}

const open = ref(false)
const replacing = ref<string>()
const draft = ref(suggestion())
const problem = ref<string | null>(null)
let suggested = JSON.stringify(draft.value)
watch(periods, () => {
  const untouched = JSON.stringify(draft.value) === suggested
  const next = suggestion()
  suggested = JSON.stringify(next)
  if (untouched && !replacing.value) draft.value = next
})

function edit(period: Period) {
  draft.value = { ...period }
  replacing.value = period.from
  problem.value = null
  open.value = true
}

function stop() {
  replacing.value = undefined
  problem.value = null
  open.value = false
  draft.value = suggestion()
}

async function save() {
  problem.value = periodProblem(draft.value, periods.value, replacing.value)
  if (problem.value) return
  const period = { ...draft.value }
  await savePeriod(period, replacing.value)
  stop()
  say('Fechas guardadas')
}

async function remove(period: Period) {
  await removePeriod(period)
  stop()
  say('Fechas borradas', () => savePeriod(period))
}
</script>

<template>
  <section>
    <h2 class="mb-1.5 text-lg">Fechas de cobro de tu carta</h2>
    <p v-if="!sorted.length" class="text-soft">
      Aún no has puesto fechas. La app calcula quincenas de 14 días y las marca “por confirmar”. Al
      corregirlas no se pierde ningún día.
    </p>
    <button
      v-for="period in sorted"
      :key="period.from"
      type="button"
      class="flex min-h-11 w-full justify-between gap-3 border-b border-line py-3 text-left hover:bg-mauve-50"
      @click="edit(period)"
    >
      <span>Del {{ dateRange(period) }}</span>
      <strong class="text-right">{{ dayAndMonth(period.payDate) }}</strong>
    </button>

    <form v-if="wide || open" class="pt-4.5" @submit.prevent="save">
      <PeriodFields v-model="draft" :problem="problem" />
      <div class="mt-3.5 flex flex-wrap gap-2.5">
        <button type="submit" class="pill pill-line">
          {{ replacing ? 'Guardar fecha' : 'Agregar fecha' }}
        </button>
        <button
          v-if="replacing"
          type="button"
          class="link min-h-11 px-3 text-wine!"
          @click="remove(periods.find(({ from }) => from === replacing)!)"
        >
          Borrar
        </button>
        <button v-if="replacing || !wide" type="button" class="link min-h-11 px-3" @click="stop">
          Cancelar
        </button>
      </div>
    </form>
    <button v-else type="button" class="pill pill-line mt-3.5 w-full" @click="open = true">
      {{ sorted.length ? 'Agregar otra fecha' : 'Agregar fecha' }}
    </button>
  </section>
</template>
