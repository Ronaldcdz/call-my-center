<script setup lang="ts">
import { computed } from 'vue'
import { dateRange, dayAndMonth, duration, rdOf } from '@/domain/format'
import { fortnightOf } from '../hours'
import { useView } from '../view'
import AppIcon from './AppIcon.vue'
import SyncNote from './SyncNote.vue'
import TaxSwitch from './TaxSwitch.vue'

const { date, period, isCurrent, queryFor } = useView()
const fortnight = computed(() => fortnightOf(period.value))

const links = [
  { to: 'today', name: 'Hoy', icon: 'clock', also: 'add' },
  { to: 'fortnight', name: 'Quincena', icon: 'calendar' },
  { to: 'settings', name: 'Ajustes', icon: 'sliders' },
] as const
</script>

<template>
  <div
    class="on-dark flex w-66 shrink-0 flex-col overflow-y-auto bg-plum-900 px-5 pt-6 pb-5.5 text-white"
  >
    <div class="pl-3 text-[22px] font-bold">Call my center</div>
    <nav aria-label="Principal" class="mt-4.5 flex flex-col gap-1">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="{ name: link.to, query: link.to === 'settings' ? {} : queryFor(date) }"
        :aria-current="
          $route.name === link.to || ('also' in link && $route.name === link.also)
            ? 'page'
            : undefined
        "
        class="flex min-h-11 items-center gap-3 rounded-[10px] px-3 font-medium hover:bg-plum-800 aria-[current=page]:bg-plum-700 aria-[current=page]:font-bold"
      >
        <AppIcon :name="link.icon" :size="22" />{{ link.name }}
      </RouterLink>
    </nav>

    <section aria-label="Tu dinero" class="mt-7.5 border-t border-plum-600 px-3 pt-6">
      <h2>{{ isCurrent ? 'Esta quincena' : dateRange(period) }}</h2>
      <div class="mt-1 text-[40px] leading-[1.15] font-semibold tracking-tight" data-testid="total">
        {{ rdOf(fortnight.pay.net) }}
      </div>
      <div class="text-sm text-plum-200">
        Cobras el {{ dayAndMonth(period.payDate) }}{{ period.confirmed ? '' : ', por confirmar' }}
      </div>
      <div class="mt-5.5 text-sm text-plum-200">Sin los descuentos</div>
      <div class="text-xl font-semibold">{{ rdOf(fortnight.pay.gross) }}</div>
      <div class="mt-3.5 text-sm text-plum-200">
        {{ duration(fortnight.pay.overMinutes) }} de más
      </div>
      <div class="text-xl font-semibold text-pink-light">
        {{ rdOf(fortnight.pay.net - fortnight.pay.gross) }}
      </div>
    </section>

    <div class="mt-5.5 border-t border-plum-600 px-3 pt-4.5">
      <TaxSwitch :taxes="fortnight.taxes" dark />
    </div>
    <SyncNote class="mt-auto px-3 pt-6 text-plum-200" />
  </div>
</template>
