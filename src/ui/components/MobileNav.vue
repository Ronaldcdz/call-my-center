<script setup lang="ts">
import { useView } from '../view'
import AppIcon from './AppIcon.vue'

const { date, queryFor } = useView()
const links = [
  { to: 'today', name: 'Hoy', icon: 'clock' },
  { to: 'fortnight', name: 'Quincena', icon: 'calendar' },
  { to: 'settings', name: 'Ajustes', icon: 'sliders' },
] as const
</script>

<template>
  <nav
    aria-label="Principal"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
  >
    <div class="mx-auto grid h-14.5 max-w-160 grid-cols-3 text-sm">
      <RouterLink
        v-for="link in links"
        :key="link.to"
        :to="{ name: link.to, query: link.to === 'settings' ? {} : queryFor(date) }"
        :aria-current="$route.name === link.to ? 'page' : undefined"
        class="flex flex-col items-center justify-center gap-0.5 text-soft outline-offset-[-4px] aria-[current=page]:font-bold aria-[current=page]:text-plum-900"
      >
        <AppIcon :name="link.icon" />{{ link.name }}
      </RouterLink>
    </div>
  </nav>
</template>
