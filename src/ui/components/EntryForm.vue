<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { isIsoDate } from '@/domain/dates'
import { defaultDraft, draftOf } from '@/domain/defaults'
import { describeEffect } from '@/domain/describe'
import {
  applyDraft,
  replacedBy,
  KIND_NAMES,
  removeFromDay,
  startingPoint,
  type Draft,
  type DraftKind,
} from '@/domain/edit'
import { dateRange, fromField, fullDate, rd, timeRange, toField } from '@/domain/format'
import { planVacation } from '@/domain/vacation'
import type { IsoDate } from '@/domain/types'
import { useDayActions } from '../actions'
import { KIND_BG } from '../colors'
import { forgetDraft, keepDraft, keptDraft, openDrafts } from '../draft'
import { contextOf, dayOf } from '../hours'
import { useView } from '../view'
import AppIcon from './AppIcon.vue'

const KINDS: DraftKind[] = [
  'break',
  'lunch',
  'dispo',
  'meeting',
  'vto',
  'upvto',
  'note',
  'extra',
  'vacation',
]

defineProps<{ wide?: boolean }>()

const route = useRoute()
const router = useRouter()
const { date, queryFor } = useView()
const { change, changeDays } = useDayActions()

/** The day being written: the one on screen, unless the vacation starts on another. */
const target = computed(() => draft.value.days?.from ?? date.value)
const view = computed(() => dayOf(target.value))
const context = computed(() => contextOf(target.value))
const base = computed(() => startingPoint(view.value.state, context.value))

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** The form as it opens: something to change, a kind chosen from the day, or a new break. */
function opening(): Draft {
  const kept = keptDraft(route.fullPath)
  if (kept) return kept
  const { state, usual } = dayOf(date.value)
  const context = contextOf(date.value)
  const existing = route.query.id && draftOf(text(route.query.id), state, context)
  if (existing) return existing
  const asked = text(route.query.tipo) as DraftKind
  const kind = [...KINDS, 'shift'].includes(asked) ? asked : usual ? 'break' : 'extra'
  const draft = defaultDraft(kind, state, context)
  return {
    ...draft,
    start: fromField(text(route.query.desde)) ?? draft.start,
    end: fromField(text(route.query.hasta)) ?? draft.end,
  }
}

const draft = ref<Draft>(opening())
const dispoText = ref(draft.value.kind === 'dispo' ? String(draft.value.dispo) : '')
watch(
  () => route.fullPath,
  () => {
    if (route.name !== 'add') return
    draft.value = opening()
    dispoText.value = String(draft.value.dispo)
  },
)

/** Something that was opened to be changed, not a new one. */
const saved = computed(() => {
  const { state } = view.value
  if (draft.value.kind === 'dispo') return state.day?.dispo != null
  if (draft.value.kind === 'shift') return state.day !== null
  if (draft.value.kind === 'upvto') return state.day?.upvto ?? false
  return state.entries.some(({ id, assumed }) => id === draft.value.id && !assumed)
})
/** Opened from the day: the kind is already decided. */
const editing = computed(() => Boolean(route.query.id) || draft.value.kind === 'shift')

/** The usual pause that will be replaced with the real one. */
const replaced = computed(() =>
  base.value.entries.find(({ id, assumed }) => id === draft.value.id && assumed),
)

function pick(kind: DraftKind) {
  const next = defaultDraft(kind, dayOf(date.value).state, contextOf(date.value))
  // What was typed comes along, but it does not erase the note of something already saved.
  draft.value = { ...next, note: next.note || draft.value.note }
  dispoText.value = String(draft.value.dispo)
}

function addAnother() {
  const { end } = draft.value
  draft.value = { ...draft.value, id: undefined, start: (end + 60) % 1440, end: (end + 75) % 1440 }
}

function setTime(field: 'start' | 'end', event: Event) {
  const minute = fromField((event.target as HTMLInputElement).value)
  if (minute === null) return
  const next = { ...draft.value, [field]: minute }
  // A break stands for the usual one closest to it, not always for the first.
  if (field === 'start' && replaced.value && !editing.value)
    next.id = replacedBy(next.kind, base.value, minute)?.id
  draft.value = next
}

function setDay(field: 'from' | 'to', event: Event) {
  const day = (event.target as HTMLInputElement).value
  const { days, note } = draft.value
  if (!days || !isIsoDate(day)) return
  if (field === 'to') {
    draft.value = { ...draft.value, days: { ...days, to: day } }
    return
  }
  // The usual hours depend on the time of the year.
  const next = defaultDraft('vacation', dayOf(day).state, contextOf(day))
  draft.value = { ...next, note, days: { from: day, to: days.to < day ? day : days.to } }
}

function setDispo(event: Event) {
  dispoText.value = (event.target as HTMLInputElement).value
  const minutes = dispoText.value === '' ? Number.NaN : Number(dispoText.value)
  draft.value = { ...draft.value, dispo: minutes }
}

/** Vacation on more than one day, which always takes whole days. */
const vacation = computed(() => {
  const { days, note } = draft.value
  if (!days || days.from === days.to) return null
  return planVacation(days, note, (day) => ({ state: dayOf(day).state, context: contextOf(day) }))
})

const hasTime = computed(() => !vacation.value && !['dispo', 'upvto'].includes(draft.value.kind))
const effect = computed(
  () => vacation.value?.effect ?? describeEffect(view.value.state, draft.value, context.value),
)
/** The day or days being written, as the form says them. */
const when = computed(() => {
  const { days } = draft.value
  return days && days.from < days.to ? `Del ${dateRange(days)}` : fullDate(target.value)
})
const title = computed(() =>
  editing.value
    ? saved.value
      ? `Cambiar ${KIND_NAMES[draft.value.kind].toLowerCase().replace('upvto', 'UPVTO').replace('vto', 'VTO')}`
      : KIND_NAMES[draft.value.kind]
    : 'Agregar a tu día',
)
const rates = computed(() => {
  const double = { double: true, name: 'No agendado o feriado', rate: context.value.terms.double }
  if (base.value.day?.holiday) return [double]
  return [{ double: false, name: 'Día de semana', rate: context.value.terms.hourly }, double]
})

watch(
  [draft, date],
  () => {
    openDrafts.value = vacation.value?.days ?? [{ date: target.value, draft: draft.value }]
    keepDraft(route.fullPath, draft.value)
  },
  { immediate: true, deep: true },
)
onUnmounted(() => {
  openDrafts.value = []
  // Leaving in any way discards it. Turning the phone also remounts the form, and that is not leaving.
  if (route.name !== 'add') forgetDraft()
})

function leaveTo(day: IsoDate) {
  forgetDraft()
  return router.push({ name: 'today', query: queryFor(day) })
}
const close = () => leaveTo(date.value)

const saving = ref(false)
async function save() {
  if (effect.value.problem || saving.value) return
  const day = target.value
  const result = applyDraft(view.value.state, draft.value, context.value)
  saving.value = true
  try {
    if (vacation.value) {
      const { days, holidays } = vacation.value
      await changeDays(
        [...days, ...holidays].map(({ date, state }) => ({ date, state })),
        `Vacaciones: ${days.length} ${days.length === 1 ? 'día guardado' : 'días guardados'}`,
      )
    } else if (result.ok) {
      await change(day, result.state, `${KIND_NAMES[draft.value.kind]}: guardado`)
    }
    await leaveTo(day)
  } finally {
    saving.value = false
  }
}

const removeLabel = computed(() =>
  ['shift', 'upvto'].includes(draft.value.kind) ? 'Borrar este día' : 'Borrar',
)
async function remove() {
  const { kind, id } = draft.value
  const target = kind === 'dispo' ? 'dispo' : kind === 'shift' || kind === 'upvto' ? 'day' : id!
  await change(
    date.value,
    removeFromDay(view.value.state, target),
    target === 'day' ? 'Día borrado' : `${KIND_NAMES[kind]}: borrado`,
  )
  await close()
}
</script>

<template>
  <form
    class="flex flex-col"
    :class="wide ? 'min-h-full px-5.5 pt-3 pb-5.5' : 'min-h-dvh pt-[env(safe-area-inset-top)]'"
    :aria-label="title"
    @submit.prevent="save"
    @keydown.esc="close"
  >
    <div class="mx-auto w-full max-w-160" :class="wide ? '' : 'px-5 pt-1'">
      <div class="flex items-center justify-between">
        <component :is="wide ? 'h2' : 'h1'" :class="wide ? 'text-[22px]' : 'text-[26px]'">
          {{ title }}
        </component>
        <button type="button" aria-label="Cerrar" class="icon-button -mr-2.5" @click="close">
          <AppIcon name="close" :size="22" :weight="2.4" />
        </button>
      </div>
      <p class="text-soft">{{ when }}</p>
    </div>

    <div
      class="mx-auto flex w-full max-w-160 flex-1 flex-col gap-3.5"
      :class="wide ? 'pt-3.5 pb-5' : 'px-5 pt-3.5 pb-4'"
    >
      <div v-if="!editing" class="grid grid-cols-3 gap-2" role="group" aria-label="Qué agregar">
        <button
          v-for="kind in KINDS"
          :key="kind"
          type="button"
          :aria-pressed="draft.kind === kind"
          class="rounded-[10px] border-2 border-transparent px-0.5 font-semibold aria-pressed:border-plum-900"
          :class="[KIND_BG[kind], wide ? 'min-h-11 text-sm' : 'min-h-12 text-[15px]']"
          @click="pick(kind)"
        >
          {{ KIND_NAMES[kind] }}
        </button>
      </div>

      <div v-if="draft.days" class="grid grid-cols-2 gap-3">
        <div>
          <label for="primer-dia" class="mb-1.5 block text-sm font-semibold">Primer día</label>
          <input
            id="primer-dia"
            type="date"
            required
            class="field"
            :value="draft.days.from"
            @change="setDay('from', $event)"
          />
        </div>
        <div>
          <label for="ultimo-dia" class="mb-1.5 block text-sm font-semibold">Último día</label>
          <input
            id="ultimo-dia"
            type="date"
            required
            class="field"
            :value="draft.days.to"
            @change="setDay('to', $event)"
          />
        </div>
      </div>

      <div v-if="hasTime" class="grid grid-cols-2 gap-3">
        <div>
          <label for="desde" class="mb-1.5 block text-sm font-semibold">Desde</label>
          <input
            id="desde"
            type="time"
            required
            class="field"
            :value="toField(draft.start)"
            @change="setTime('start', $event)"
          />
        </div>
        <div>
          <label for="hasta" class="mb-1.5 block text-sm font-semibold">Hasta</label>
          <input
            id="hasta"
            type="time"
            required
            class="field"
            :value="toField(draft.end)"
            @change="setTime('end', $event)"
          />
        </div>
      </div>
      <p v-if="replaced && !editing" class="-mt-1 text-sm text-soft">
        Cambia tu {{ KIND_NAMES[replaced.kind].toLowerCase() }} de siempre, de
        {{ timeRange(replaced) }}.
        <button v-if="replaced.kind === 'break'" type="button" class="link" @click="addAnother">
          Agregar otro aparte
        </button>
      </p>

      <div
        v-if="draft.kind === 'upvto'"
        class="flex min-h-12 items-center justify-between gap-3 rounded-[10px] bg-haze px-3.5"
      >
        <strong>Todo el día</strong><span>{{ timeRange(view.usual ?? draft) }}</span>
      </div>

      <div v-if="draft.kind === 'dispo'">
        <label for="minutos" class="mb-1.5 block text-sm font-semibold">
          Minutos de dispo en todo el día
        </label>
        <input
          id="minutos"
          type="number"
          inputmode="numeric"
          min="0"
          max="1440"
          required
          class="field"
          :value="dispoText"
          @input="setDispo"
        />
      </div>

      <div
        v-if="draft.kind === 'extra'"
        class="grid grid-cols-2 gap-2.5"
        role="group"
        aria-label="Cómo se paga"
      >
        <button
          v-for="rate in rates"
          :key="rate.name"
          type="button"
          :aria-pressed="rates.length === 1 || draft.double === rate.double"
          class="min-h-14.5 rounded-[10px] border-2 border-plum-300 px-3 py-1.5 text-left text-sm leading-[1.3] font-medium aria-pressed:border-plum-900 aria-pressed:bg-kind-extra"
          @click="draft = { ...draft, double: rate.double }"
        >
          {{ rate.name }}<br /><strong>{{ rd(rate.rate) }} la hora</strong>
        </button>
      </div>

      <div v-if="draft.kind !== 'shift'">
        <label for="nota" class="mb-1.5 block text-sm font-semibold">
          {{ draft.kind === 'note' ? 'Nota' : 'Nota (opcional)' }}
        </label>
        <textarea
          id="nota"
          v-model="draft.note"
          maxlength="1000"
          :required="draft.kind === 'note'"
          :placeholder="wide || draft.days ? '¿Qué pasó?' : '¿Qué pasó en esta hora?'"
          class="field h-19! resize-none py-2.5!"
        />
      </div>

      <button
        v-if="saved"
        type="button"
        class="link min-h-11 self-start text-wine!"
        @click="remove"
      >
        {{ removeLabel }}
      </button>
    </div>

    <div
      :class="
        wide
          ? ''
          : 'on-dark sticky bottom-0 bg-plum-900 px-5 pt-3.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] text-white'
      "
    >
      <div
        aria-live="polite"
        data-testid="effect"
        :class="wide ? 'rounded-xl bg-plum-900 px-4 py-3.5 text-white' : 'mx-auto max-w-160'"
      >
        <div class="font-semibold" :class="wide ? 'text-[21px]' : 'text-2xl'">
          {{ effect.title }}
        </div>
        <div class="text-plum-200" :class="wide ? 'text-sm' : 'text-[15px]'">{{ effect.why }}</div>
      </div>
      <div v-if="wide" class="mt-3 grid grid-cols-2 gap-2.5">
        <button type="button" class="pill pill-line" @click="close">Cancelar</button>
        <button type="submit" class="pill pill-main" :disabled="effect.problem || saving">
          Guardar
        </button>
      </div>
      <button
        v-else
        type="submit"
        class="pill pill-main mx-auto mt-3.5 flex min-h-13 w-full max-w-160"
        :disabled="effect.problem || saving"
      >
        Guardar
      </button>
    </div>
  </form>
</template>
