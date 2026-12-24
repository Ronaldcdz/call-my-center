<script setup lang="ts">
import type { Period } from '@/domain/types'

defineProps<{ problem?: string | null }>()
const model = defineModel<Period>({ required: true })

const fields = [
  { key: 'from', name: 'Desde' },
  { key: 'to', name: 'Hasta' },
  { key: 'payDate', name: 'Cobras el' },
] as const
</script>

<template>
  <div>
    <div class="grid gap-2.5 sm:grid-cols-3">
      <div v-for="field in fields" :key="field.key">
        <label :for="`periodo-${field.key}`" class="mb-1.5 block text-sm font-semibold">
          {{ field.name }}
        </label>
        <input
          :id="`periodo-${field.key}`"
          type="date"
          class="field h-11! px-2.5!"
          :value="model[field.key]"
          @change="model = { ...model, [field.key]: ($event.target as HTMLInputElement).value }"
        />
      </div>
    </div>
    <p v-if="problem" role="alert" class="mt-2 text-sm font-semibold text-wine">{{ problem }}</p>
  </div>
</template>
