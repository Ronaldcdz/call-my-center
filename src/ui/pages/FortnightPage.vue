<script setup lang="ts">
import { computed } from 'vue'
import { addDays, daysBetween } from '@/domain/dates'
import { dayLine, dayStory, STATUS_NAMES } from '@/domain/describe'
import {
  dateRange,
  dayAndMonth,
  dayNumber,
  duration,
  monthName,
  pesosOf,
  rdOf,
  shortDay,
  weekdayName,
} from '@/domain/format'
import { nextPeriod, previousPeriod } from '@/domain/periods'
import AppIcon from '../components/AppIcon.vue'
import TaxSwitch from '../components/TaxSwitch.vue'
import { fortnightOf, meetingsIn, useHours, type DayView } from '../hours'
import { useView, useWide } from '../view'

const wide = useWide()
const { periods, today } = useHours()
const { period, isCurrent, queryFor, goToDay } = useView()

const fortnight = computed(() => fortnightOf(period.value))
/** Days off with nothing written are left out. */
const days = computed(() => fortnight.value.days.filter(({ status }) => status !== 'off'))

const sources = computed(() => {
  const { minutes, byBucket, vtoMinutes, upvtoMinutes } = fortnight.value.pay
  return [
    { name: 'Regulares', minutes: minutes.regular, money: byBucket.regular },
    { name: 'Hora extra', minutes: minutes.extra, money: byBucket.extra },
    { name: 'Extra al doble', minutes: minutes.extraDouble, money: byBucket.extraDouble },
    { name: 'Feriado trabajado', minutes: minutes.holidayWorked, money: byBucket.holidayWorked },
    { name: 'Feriado sin trabajar', minutes: minutes.holidayOff, money: byBucket.holidayOff },
    { name: 'Vacaciones', minutes: minutes.vacation, money: byBucket.vacation },
    { name: 'VTO', minutes: vtoMinutes, money: 0 },
    { name: 'UPVTO', minutes: upvtoMinutes, money: 0 },
  ].filter((source) => source.minutes > 0)
})

/** The month with most of the fortnight in it. */
const middle = computed(() =>
  addDays(period.value.from, Math.floor(daysBetween(period.value.from, period.value.to) / 2)),
)
const meetings = computed(() => meetingsIn(middle.value.slice(0, 7)))
const meetingsText = computed(() =>
  meetings.value.count
    ? `${meetings.value.count}, de ${duration(meetings.value.minutes)}${meetings.value.count > 1 ? ' en total' : ''}`
    : 'Ninguno',
)

/** Opens the fortnight on today when it has it, or on its first day. */
function go(target: { from: string; to: string }) {
  const day = target.from <= today.value && today.value <= target.to ? today.value : target.from
  return goToDay(day, 'fortnight')
}
const before = () => go(previousPeriod(period.value, periods.value))
const after = () => go(nextPeriod(period.value, periods.value))
const linkTo = (day: DayView) => ({ name: 'today', query: queryFor(day.date) })
</script>

<template>
  <main v-if="wide" class="px-8 pt-5 pb-6">
    <div class="flex items-center justify-between">
      <div class="flex flex-wrap items-baseline gap-x-4">
        <h1 class="text-[28px]">{{ dateRange(period) }}</h1>
        <span class="text-soft">
          Cobras el {{ dayAndMonth(period.payDate) }}{{ period.confirmed ? '' : ', por confirmar' }}
        </span>
      </div>
      <div class="flex gap-1">
        <button type="button" aria-label="Quincena anterior" class="icon-button" @click="before">
          <AppIcon name="left" :weight="2.6" />
        </button>
        <button type="button" aria-label="Quincena siguiente" class="icon-button" @click="after">
          <AppIcon name="right" :weight="2.6" />
        </button>
      </div>
    </div>
    <div class="mt-3.5 flex items-start gap-8 min-[1400px]:gap-12">
      <table class="w-full min-w-0 flex-1 table-fixed">
        <thead>
          <tr class="h-9.5 border-b border-plum-500 text-sm text-soft [&>th]:font-medium">
            <th scope="col" class="w-[11%] text-left">Día</th>
            <th scope="col" class="w-[30%] text-left">Qué pasó</th>
            <th scope="col" class="w-[15%] text-right">Horas</th>
            <th scope="col" class="w-[11%] text-right">De más</th>
            <th scope="col" class="w-[16%] text-right">Sin descuentos</th>
            <th scope="col" class="w-[17%] text-right">Con descuentos</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="day in days"
            :key="day.date"
            class="h-11 cursor-pointer border-b border-line last:border-0 hover:bg-mauve-50"
            :class="day.pay ? '' : 'text-soft'"
            @click="goToDay(day.date)"
          >
            <th scope="row" class="text-left font-semibold">
              <RouterLink :to="linkTo(day)" @click.stop>{{ shortDay(day.date) }}</RouterLink>
            </th>
            <template v-if="day.pay">
              <td class="py-1.5 pr-2.5 text-soft">{{ dayStory(day.state, day.pay) }}</td>
              <td class="text-right text-soft">{{ duration(day.pay.paidMinutes) }}</td>
              <td class="text-right font-semibold text-wine">
                {{ day.pay.overMinutes ? duration(day.pay.overMinutes) : '' }}
              </td>
              <td class="text-right">{{ pesosOf(day.pay.gross) }}</td>
              <td class="text-right font-semibold">{{ pesosOf(day.pay.net) }}</td>
            </template>
            <td v-else colspan="5">
              {{ day.status === 'written' ? '' : STATUS_NAMES[day.status] }}
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr
            class="h-13.5 border-t-2 border-plum-900 text-[17px] whitespace-nowrap [&>*]:font-semibold"
          >
            <th scope="row" colspan="2" class="text-left">Total</th>
            <td class="text-right">{{ duration(fortnight.pay.paidMinutes) }}</td>
            <td class="text-right text-wine">
              {{ fortnight.pay.overMinutes ? duration(fortnight.pay.overMinutes) : '' }}
            </td>
            <td class="text-right">{{ pesosOf(fortnight.pay.gross) }}</td>
            <td class="text-right">{{ pesosOf(fortnight.pay.net) }}</td>
          </tr>
        </tfoot>
      </table>
      <div class="w-62 shrink-0 min-[1400px]:w-75">
        <h2 class="pt-1.5 text-lg">De dónde sale</h2>
        <p v-if="!sources.length" class="py-2 text-soft">Todavía no has anotado días.</p>
        <dl>
          <div
            v-for="source in sources"
            :key="source.name"
            class="grid grid-cols-[minmax(0,1fr)_auto_72px] items-center gap-2 border-b border-line py-[11px]"
          >
            <dt>{{ source.name }}</dt>
            <dd class="text-soft">{{ duration(source.minutes) }}</dd>
            <dd class="text-right font-semibold">{{ pesosOf(source.money) }}</dd>
          </div>
        </dl>
        <section class="mt-7 rounded-xl bg-kind-meeting px-4.5 py-4">
          <h2>Meetings de {{ monthName(middle) }}</h2>
          <div class="text-[26px] leading-tight font-semibold">{{ meetingsText }}</div>
          <div v-if="meetings.last" class="text-sm">
            Último: {{ weekdayName(meetings.last).toLowerCase() }} {{ dayNumber(meetings.last) }}
          </div>
        </section>
      </div>
    </div>
  </main>

  <main v-else class="pb-5">
    <header class="on-dark bg-plum-900 pt-[env(safe-area-inset-top)] text-white">
      <div class="mx-auto flex max-w-160 flex-col gap-4.5 px-5 pt-2 pb-5">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-[22px] leading-tight">{{ dateRange(period) }}</h1>
            <div class="text-[15px] text-plum-200">
              Cobras el {{ dayAndMonth(period.payDate)
              }}{{ period.confirmed ? '' : ', por confirmar' }}
            </div>
          </div>
          <div class="-mr-2.5 flex gap-1">
            <button
              type="button"
              aria-label="Quincena anterior"
              class="icon-button"
              @click="before"
            >
              <AppIcon name="left" :weight="2.6" />
            </button>
            <button
              type="button"
              aria-label="Quincena siguiente"
              class="icon-button"
              @click="after"
            >
              <AppIcon name="right" :weight="2.6" />
            </button>
          </div>
        </div>
        <div>
          <div class="text-[15px] text-plum-200">Con los descuentos</div>
          <div class="text-[52px] leading-[1.05] font-semibold tracking-tight" data-testid="total">
            {{ rdOf(fortnight.pay.net) }}
          </div>
        </div>
        <dl class="grid grid-cols-2 gap-3 border-t border-plum-600 pt-3.5">
          <div>
            <dt class="text-sm text-plum-200">Sin los descuentos</dt>
            <dd class="text-[21px] font-semibold">{{ rdOf(fortnight.pay.gross) }}</dd>
          </div>
          <div>
            <dt class="text-sm text-plum-200">{{ duration(fortnight.pay.overMinutes) }} de más</dt>
            <dd class="text-[21px] font-semibold text-pink-light">
              {{ rdOf(fortnight.pay.net - fortnight.pay.gross) }}
            </dd>
          </div>
        </dl>
      </div>
    </header>
    <div class="bg-haze">
      <TaxSwitch :taxes="fortnight.taxes" class="mx-auto max-w-160 px-5 py-2.5" />
    </div>
    <div class="mx-auto max-w-160 px-5">
      <section class="pt-5">
        <h2 class="mb-1.5 text-lg">De dónde sale</h2>
        <p v-if="!sources.length" class="text-soft">Todavía no has anotado días.</p>
        <dl>
          <div
            v-for="source in sources"
            :key="source.name"
            class="grid grid-cols-[minmax(0,1fr)_auto_86px] gap-3 border-b border-line py-[9px]"
          >
            <dt>{{ source.name }}</dt>
            <dd class="text-soft">{{ duration(source.minutes) }}</dd>
            <dd class="text-right font-semibold">{{ pesosOf(source.money) }}</dd>
          </div>
        </dl>
      </section>
      <section class="pt-6">
        <h2 class="mb-1.5 text-lg">Día por día</h2>
        <RouterLink
          v-for="day in days"
          :key="day.date"
          :to="linkTo(day)"
          class="grid min-h-11.5 grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-1.5 last:border-0"
          :class="day.pay ? '' : 'text-soft'"
        >
          <strong>{{ shortDay(day.date) }}</strong>
          <template v-if="day.pay">
            <span>
              {{ dayLine(day.state, day.pay).text }}
              <span v-if="day.pay.overMinutes" class="block text-sm text-wine">
                {{ dayLine(day.state, day.pay).over }}
              </span>
            </span>
            <strong>{{ pesosOf(day.pay.net) }}</strong>
          </template>
          <span v-else>{{ day.status === 'written' ? '' : STATUS_NAMES[day.status] }}</span>
        </RouterLink>
      </section>
      <section
        class="mt-4 flex items-center justify-between gap-3 rounded-[10px] bg-kind-meeting px-4 py-3.5"
      >
        <div>
          <h2>Meetings de {{ monthName(middle) }}</h2>
          <div v-if="meetings.last" class="text-sm">
            Último: {{ weekdayName(meetings.last).toLowerCase() }} {{ dayNumber(meetings.last) }}
          </div>
        </div>
        <div class="text-right text-lg font-semibold">{{ meetingsText }}</div>
      </section>
      <p v-if="!isCurrent" class="pt-3 text-center">
        <button type="button" class="link min-h-11" @click="goToDay(today, 'fortnight')">
          Ver la quincena de hoy
        </button>
      </p>
    </div>
  </main>
</template>
