<script setup lang="ts">
import { es } from '@nuxt/ui/locale'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { startAccount } from './account'
import MobileNav from './components/MobileNav.vue'
import SideBar from './components/SideBar.vue'
import UpdateBar from './components/UpdateBar.vue'
import { useHours } from './hours'
import { useWide } from './view'

const { ready, failed } = useHours()
const route = useRoute()
const router = useRouter()
const wide = useWide()

startAccount()

const bare = computed(() => route.meta.bare === true)
/** On a phone the form takes the whole screen. */
const showNav = computed(() => !bare.value && route.name !== 'add')

// The data can appear or go away by itself: signing in, signing out, or in another tab.
watch(ready, (now) => {
  if (now && route.name === 'welcome') void router.replace({ name: 'today' })
  if (!now && !bare.value) void router.replace({ name: 'welcome' })
})
</script>

<template>
  <UApp
    :locale="es"
    :toaster="{
      position: 'bottom-center',
      progress: false,
      // One at a time, so an old “Deshacer” cannot take back what was written after it.
      max: 1,
      // Never over the button that adds or the one that saves.
      ui: {
        viewport: wide
          ? 'bottom-3'
          : showNav
            ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(9.5rem+env(safe-area-inset-bottom))]',
      },
    }"
  >
    <main v-if="failed" class="mx-auto max-w-120 px-5 py-16 text-center">
      <h1 class="text-2xl">No se pudieron abrir tus datos</h1>
      <p class="mt-3 text-soft">
        Tu navegador no deja guardar datos. Pasa en ventanas privadas o si el teléfono no tiene
        espacio. Lo que tenías no se ha borrado.
      </p>
    </main>
    <template v-else-if="bare">
      <RouterView />
    </template>
    <div v-else-if="wide" class="flex h-dvh overflow-hidden">
      <SideBar />
      <div class="min-w-0 flex-1 overflow-y-auto"><RouterView /></div>
    </div>
    <div v-else :class="showNav ? 'pb-[calc(3.625rem+env(safe-area-inset-bottom))]' : ''">
      <RouterView />
      <MobileNav v-if="showNav" />
    </div>
    <UpdateBar />
  </UApp>
</template>
