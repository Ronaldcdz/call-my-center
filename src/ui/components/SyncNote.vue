<script setup lang="ts">
import { computed } from 'vue'
import { useAccount } from '../account'

const { user, syncState, pending } = useAccount()
const text = computed(() => {
  if (syncState.value === 'offline')
    return pending.value ? 'Sin internet. Se sube cuando vuelva.' : 'Sin internet.'
  if (syncState.value === 'failed') return 'No se pudo sincronizar. Se intenta otra vez.'
  if (syncState.value === 'syncing' || pending.value) return 'Sincronizando…'
  return 'Todo sincronizado.'
})
</script>

<template>
  <p v-if="user" class="text-sm" role="status" data-testid="sync">{{ text }}</p>
</template>
