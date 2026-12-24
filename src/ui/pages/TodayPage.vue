<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { addDays, eachDay, startOfWeek } from '@/domain/dates'
import { STATUS_NAMES } from '@/domain/describe'
import {
  dateRange,
  dayAndMonth,
  dayNumber,
  duration,
  fullDate,
  monthName,
  rdOf,
  shortDay,
  SHORT_WEEKDAYS,
  timeRange,
} from '@/domain/format'
import { shiftOf } from '@/domain/pay'
import { useDayActions } from '../actions'
import AppIcon from '../components/AppIcon.vue'
import DayExtras from '../components/DayExtras.vue'
import DayPanel from '../components/DayPanel.vue'
import DayTimeline from '../components/DayTimeline.vue'
import EntryForm from '../components/EntryForm.vue'
import WeekGrid from '../components/WeekGrid.vue'
import { dayOf, fortnightOf, useHours } from '../hours'
import { useView, useWide } from '../view'

const route = useRoute()
const wide = useWide()
const { today } = useHours()
const { date, period, isCurrent, queryFor, goToDay } = useView()
const { openForm, openKind } = useDayActions()

const adding = computed(() => route.name === 'add')
const view = computed(() => dayOf(date.value))
const fortnight = computed(() => fortnightOf(period.value))
const week = computed(() => {
  const from = startOfWeek(date.value)
  return eachDay(from, addDays(from, 6))
})
const shift = computed(() => (view.value.state.day ? shiftOf(view.value.state.day) : null))
const isToday = computed(() => date.value === today.value)
const hasTimeline = computed(
  () =>
    view.value.state.day !== null || view.value.usual !== null || view.value.state.entries.length,
)
</script>

<template>
  <div v-if="wide" class="flex h-full">
    <main class="min-w-0 flex-1 overflow-y-auto"><WeekGrid /></main>
    <aside
      :aria-label="adding ? 'Agregar' : 'Día elegido'"
      class="w-87 shrink-0 overflow-y-auto border-l border-line"
    >
      <EntryForm v-if="adding" wide />
      <DayPanel v-else :view="view" />
    </aside>
  </div>

  <main v-else-if="adding"><EntryForm /></main>

  <main v-else class="pb-24">
    <header class="on-dark bg-plum-900 pt-[env(safe-area-inset-top)] text-white">
      <div class="mx-auto flex max-w-160 flex-col gap-3 px-5 pt-2.5 pb-4">
        <div class="flex items-baseline justify-between gap-3">
          <h1 class="text-[17px]">{{ isCurrent ? 'Esta quincena' : dateRange(period) }}</h1>
          <span class="text-right text-sm text-plum-200">
            Cobras el {{ dayAndMonth(period.payDate)
            }}{{ period.confirmed ? '' : ', por confirmar' }}
          </span>
        </div>
        <div class="flex items-end justify-between gap-3">
          <div class="text-[42px] leading-none font-semibold tracking-tight" data-testid="total">
            {{ rdOf(fortnight.pay.net) }}
          </div>
          <RouterLink
            :to="{ name: 'fortnight', query: queryFor(date) }"
            class="flex min-h-11 items-end text-[15px] font-semibold text-pink-light underline underline-offset-3"
          >
            Ver detalle
          </RouterLink>
        </div>
        <dl class="grid grid-cols-3 gap-3 border-t border-plum-600 pt-3.5">
          <div>
            <dt class="text-[13px] text-plum-200">{{ isToday ? 'Hoy' : shortDay(date) }}</dt>
            <dd class="text-[19px] font-semibold" data-testid="day-pay">
              {{ rdOf(view.pay?.net ?? 0) }}
            </dd>
          </div>
          <div>
            <dt class="text-[13px] text-plum-200">Horas pagadas</dt>
            <dd class="text-[19px] font-semibold">{{ duration(view.pay?.paidMinutes ?? 0) }}</dd>
          </div>
          <div>
            <dt class="text-[13px] text-plum-200">Tiempo de más</dt>
            <dd class="text-[19px] font-semibold text-pink-light">
              {{ duration(view.pay?.overMinutes ?? 0) }}
            </dd>
          </div>
        </dl>
      </div>
    </header>

    <div class="border-b border-line">
      <div
        class="mx-auto grid max-w-160 grid-cols-[28px_repeat(7,minmax(0,1fr))_28px] px-1 pt-2.5 pb-2"
      >
        <button
          type="button"
          aria-label="Semana anterior"
          class="flex items-center justify-center"
          @click="goToDay(addDays(date, -7))"
        >
          <AppIcon name="left" :size="20" :weight="2.6" />
        </button>
        <button
          v-for="day in week"
          :key="day"
          type="button"
          :aria-pressed="day === date"
          class="group flex min-h-14.5 flex-col items-center gap-1"
          @click="goToDay(day)"
        >
          <span class="text-[13px] text-soft">{{ SHORT_WEEKDAYS[week.indexOf(day)] }}</span>
          <span
            class="flex size-9 items-center justify-center rounded-full text-[17px] font-semibold group-aria-pressed:bg-plum-900 group-aria-pressed:text-white"
            :class="day === today ? 'ring-1 ring-plum-400 ring-inset' : ''"
          >
            {{ dayNumber(day) }}
          </span>
          <span class="sr-only">de {{ monthName(day) }}</span>
        </button>
        <button
          type="button"
          aria-label="Semana siguiente"
          class="flex items-center justify-center"
          @click="goToDay(addDays(date, 7))"
        >
          <AppIcon name="right" :size="20" :weight="2.6" />
        </button>
      </div>
    </div>

    <div class="mx-auto max-w-160">
      <div class="flex items-baseline justify-between gap-3 px-5 pt-3.5 pb-2.5">
        <h2 class="text-lg">{{ fullDate(date) }}</h2>
        <span v-if="shift" class="text-sm whitespace-nowrap text-soft">{{ timeRange(shift) }}</span>
        <span v-else-if="view.status !== 'written'" class="text-sm font-semibold text-soft">
          {{ STATUS_NAMES[view.status] }}
        </span>
      </div>
      <p v-if="!isToday" class="-mt-3 px-5 pb-1">
        <button type="button" class="link min-h-11 text-sm" @click="goToDay(today)">
          Volver a hoy
        </button>
      </p>
      <DayExtras v-if="view.usual && !view.state.day" :view="view" class="px-5 pb-5" />
      <DayTimeline v-if="hasTimeline" :view="view" />
      <p v-else class="px-5 py-2 text-soft">
        Este día no te toca trabajar. Si trabajaste, agrega tus horas extra.
      </p>

      <button
        v-if="view.pay && (shift || view.pay.dispo.allowed)"
        type="button"
        class="mr-22 ml-5 mt-2 block w-[calc(100%-6.75rem)] border-t border-line py-3 text-left"
        @click="openKind(date, 'dispo')"
      >
        <span class="flex justify-between font-semibold">
          <span>Dispo del día</span>
          <span>
            {{
              view.state.day!.dispo === null
                ? 'Sin anotar'
                : `${view.pay.dispo.used} de ${view.pay.dispo.allowed} min`
            }}
          </span>
        </span>
        <span v-if="view.pay.dispo.over" class="block text-sm font-semibold text-wine">
          {{ duration(view.pay.dispo.over) }} de más: −{{
            rdOf(view.pay.dispo.over * view.pay.rate)
          }}
        </span>
        <span v-else-if="view.state.day!.dispo === null" class="block text-sm text-soft">
          Te tocan {{ view.pay.dispo.allowed }} min.
        </span>
      </button>
      <DayExtras v-if="view.state.day || !view.usual" :view="view" class="mr-22 ml-5 mt-1" />
    </div>

    <button
      type="button"
      aria-label="Agregar"
      class="fixed right-5 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex size-14 items-center justify-center rounded-full bg-pink text-ink shadow-[0_3px_10px_rgb(36_18_46/.28)]"
      @click="openForm(date)"
    >
      <AppIcon name="plus" :size="28" :weight="2.6" />
    </button>
  </main>
</template>
