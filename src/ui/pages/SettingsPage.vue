<script setup lang="ts">
import { computed } from 'vue'
import type { Settings } from '@/domain/types'
import { useAccount } from '../account'
import AccountSection from '../components/AccountSection.vue'
import DataSection from '../components/DataSection.vue'
import InstallGuide from '../components/InstallGuide.vue'
import PaySection from '../components/PaySection.vue'
import PeriodsSection from '../components/PeriodsSection.vue'
import ScheduleFields from '../components/ScheduleFields.vue'
import { useHours } from '../hours'

const { settings, saveSettings } = useHours()
const { hasAccounts } = useAccount()

/** The schedule is saved as it is changed: days already written down keep the hours they had. */
const schedule = computed<Settings>({
  get: () => settings.value,
  set: ({ winterStart, winterEnd, summerStart, summerEnd, weekdays }) =>
    void saveSettings({ winterStart, winterEnd, summerStart, summerEnd, weekdays }),
})
</script>

<template>
  <main>
    <header
      class="on-dark bg-plum-900 pt-[env(safe-area-inset-top)] text-white lg:bg-transparent lg:pt-0 lg:text-ink"
    >
      <div
        class="mx-auto max-w-160 px-5 pt-2.5 pb-5 lg:flex lg:max-w-none lg:items-baseline lg:gap-4 lg:px-10 lg:pt-6 lg:pb-0"
      >
        <h1 class="text-[26px] lg:text-[28px]">Ajustes</h1>
        <p class="text-[15px] text-plum-200 lg:text-base lg:text-soft">
          Se llenan una vez y la app hace la cuenta.
        </p>
      </div>
    </header>
    <div
      class="mx-auto grid max-w-160 gap-7 px-5 pt-5.5 pb-8 lg:max-w-none lg:grid-cols-2 lg:gap-12 lg:px-10 lg:pt-7 xl:gap-18"
    >
      <div class="flex min-w-0 flex-col gap-7 lg:gap-9">
        <PaySection />
        <InstallGuide class="max-lg:hidden" />
      </div>
      <div class="flex min-w-0 flex-col gap-7 lg:gap-9">
        <section>
          <h2 class="mb-1.5 text-lg">Tu horario</h2>
          <ScheduleFields v-model="schedule" />
        </section>
        <PeriodsSection />
        <AccountSection v-if="hasAccounts" />
        <DataSection />
        <InstallGuide class="lg:hidden" />
        <p class="text-sm">
          <RouterLink :to="{ name: 'privacy' }" class="link">Privacidad</RouterLink>
        </p>
      </div>
    </div>
  </main>
</template>
