<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'

const CHECK_EVERY = 60 * 60 * 1000

const { needRefresh, updateServiceWorker } = useRegisterSW({
  onRegisteredSW(_url, registration) {
    if (!registration) return
    setInterval(() => {
      if (navigator.onLine) registration.update().catch(() => {})
    }, CHECK_EVERY)
  },
})
</script>

<template>
  <div
    v-if="needRefresh"
    role="status"
    class="on-dark fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-120 items-center justify-between gap-3 rounded-xl bg-plum-900 py-2 pr-2 pl-4 text-white shadow-lg lg:bottom-6"
  >
    <span>Hay una versión nueva. No pierdes nada de lo escrito.</span>
    <button type="button" class="pill pill-main min-h-11 px-4" @click="updateServiceWorker(true)">
      Actualizar
    </button>
  </div>
</template>
