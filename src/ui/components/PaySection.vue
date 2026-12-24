<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dayAndMonth, fromMinutesField, fromMoneyField, rd, toMoneyField } from '@/domain/format'
import { termsOn } from '@/domain/pay'
import type { Terms } from '@/domain/types'
import { useSay } from '../actions'
import { FROM_THE_START, useHours } from '../hours'
import NumberRow from './NumberRow.vue'

const {
  terms,
  settings,
  today,
  data,
  periodOf,
  saveTerms,
  replaceTerms,
  removeTerms,
  saveSettings,
} = useHours()
const say = useSay()

const current = computed(() => termsOn(today.value, terms.value)!)
const read = () => ({
  hourly: toMoneyField(current.value.hourly),
  double: toMoneyField(current.value.double),
  other: toMoneyField(settings.value.otherDeductions),
  lunch: String(current.value.lunch),
  breaks: String(current.value.breaks),
  dispo: String(current.value.dispo),
})
const text = ref(read())
let shown = read()
/** Something else was saved, here or on another device: only what is not being typed follows it. */
watch([current, settings], () => {
  const now = read()
  for (const field of Object.keys(now) as (keyof typeof now)[])
    if (text.value[field] === shown[field]) text.value[field] = now[field]
  shown = now
})

const parsed = computed(() => ({
  hourly: fromMoneyField(text.value.hourly),
  double: fromMoneyField(text.value.double),
  other: fromMoneyField(text.value.other),
  lunch: fromMinutesField(text.value.lunch),
  breaks: fromMinutesField(text.value.breaks),
  dispo: fromMinutesField(text.value.dispo),
}))
const valid = computed(() => Object.values(parsed.value).every((value) => value !== null))
const termsChanged = computed(() =>
  (['hourly', 'double', 'lunch', 'breaks', 'dispo'] as const).some(
    (field) => parsed.value[field] !== current.value[field],
  ),
)
const changed = computed(
  () => termsChanged.value || parsed.value.other !== settings.value.otherDeductions,
)

/** Someone paid double keeps being paid double after a raise, unless they say otherwise. */
function setHourly(value: string) {
  const before = fromMoneyField(text.value.hourly)
  const after = fromMoneyField(value)
  const follows = before !== null && parsed.value.double === before * 2
  text.value.hourly = value
  if (follows && after !== null) text.value.double = toMoneyField(after * 2)
}

const hasDays = computed(() => data.value.days.length > 0)
const scope = ref<'from' | 'all'>('from')
const since = ref(periodOf(today.value).from)

const versions = computed(() =>
  terms.value.length > 1 ? [...terms.value].sort((a, b) => (a.from < b.from ? 1 : -1)) : [],
)

async function save() {
  if (!valid.value) return
  const { hourly, double, other, lunch, breaks, dispo } = parsed.value
  const next: Terms = {
    from: since.value,
    hourly: hourly!,
    double: double!,
    lunch: lunch!,
    breaks: breaks!,
    dispo: dispo!,
  }
  const useDate = hasDays.value && scope.value === 'from'
  // Saving refreshes the screen, so what has to be saved is decided before the first one.
  const newTerms = termsChanged.value
  if (newTerms && useDate && !since.value) return
  if (other !== settings.value.otherDeductions) await saveSettings({ otherDeductions: other! })
  if (newTerms) await (useDate ? saveTerms(next) : replaceTerms(next))
  text.value = read()
  say('Cambios guardados')
}
</script>

<template>
  <form @submit.prevent="save">
    <h2 class="mb-1.5 text-lg">Tu pago</h2>
    <NumberRow
      id="tarifa"
      :model-value="text.hourly"
      label="Hora normal"
      unit="pesos"
      :valid="parsed.hourly !== null"
      @update:model-value="setHourly"
    />
    <NumberRow
      id="doble"
      v-model="text.double"
      label="No agendado o feriado"
      unit="pesos"
      :valid="parsed.double !== null"
    />
    <NumberRow
      id="otros"
      v-model="text.other"
      label="Otros descuentos por cobro"
      unit="pesos"
      :valid="parsed.other !== null"
    />

    <h2 class="mt-6 mb-1.5 text-lg lg:mt-8.5">Tiempo que te toca</h2>
    <NumberRow
      id="lunch"
      v-model="text.lunch"
      label="Lunch, sin pago"
      unit="min"
      :valid="parsed.lunch !== null"
    />
    <NumberRow
      id="breaks"
      v-model="text.breaks"
      label="Breaks, en total al día"
      unit="min"
      :valid="parsed.breaks !== null"
    />
    <NumberRow
      id="dispo"
      v-model="text.dispo"
      label="Dispo por cada 8 horas"
      unit="min"
      :valid="parsed.dispo !== null"
    />

    <div v-if="changed" class="mt-4 rounded-xl bg-haze p-4">
      <fieldset v-if="termsChanged && hasDays" class="mb-4">
        <legend class="mb-2 font-semibold">¿Desde cuándo vale el cambio?</legend>
        <label class="flex min-h-11 items-center gap-2.5">
          <input v-model="scope" type="radio" value="from" class="size-5 accent-plum-900" />
          Desde un día. Lo anterior queda igual.
        </label>
        <input
          v-if="scope === 'from'"
          v-model="since"
          type="date"
          required
          aria-label="Día desde el que vale"
          class="field mb-1 h-11! max-w-50"
        />
        <label class="flex min-h-11 items-center gap-2.5">
          <input v-model="scope" type="radio" value="all" class="size-5 accent-plum-900" />
          Para todos los días. Estaba mal puesto.
        </label>
      </fieldset>
      <div class="flex flex-wrap gap-2.5">
        <button type="submit" class="pill pill-main" :disabled="!valid">Guardar cambios</button>
        <button type="button" class="pill pill-line" @click="text = read()">Cancelar</button>
      </div>
    </div>

    <section v-if="versions.length" class="mt-5">
      <h3 class="text-sm">Cambios guardados</h3>
      <div
        v-for="version in versions"
        :key="version.from"
        class="flex min-h-11 items-center justify-between gap-3 border-b border-line text-sm"
      >
        <span>
          {{
            version.from === FROM_THE_START
              ? 'Al principio'
              : `Desde el ${dayAndMonth(version.from)} de ${version.from.slice(0, 4)}`
          }}: {{ rd(version.hourly) }} la hora
        </span>
        <button
          v-if="version.from !== FROM_THE_START"
          type="button"
          class="link min-h-11 px-2"
          :aria-label="`Borrar el cambio del ${dayAndMonth(version.from)}`"
          @click="removeTerms(version.from)"
        >
          Borrar
        </button>
      </div>
    </section>
  </form>
</template>
