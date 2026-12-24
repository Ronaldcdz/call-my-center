<script setup lang="ts">
defineProps<{ id: string; label: string; unit: string; valid: boolean }>()
const text = defineModel<string>({ required: true })
</script>

<template>
  <div
    class="grid grid-cols-[minmax(0,1fr)_96px_44px] items-center gap-2.5 border-b border-line py-[7px] lg:grid-cols-[minmax(0,1fr)_110px_56px] lg:gap-3 lg:py-2"
  >
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="text"
      type="text"
      :inputmode="unit === 'min' ? 'numeric' : 'decimal'"
      autocomplete="off"
      class="field h-11! text-right"
      :aria-invalid="!valid"
      :aria-describedby="valid ? undefined : `${id}-problem`"
    />
    <span class="text-sm text-soft">{{ unit }}</span>
    <span v-if="!valid" :id="`${id}-problem`" class="col-span-3 text-right text-sm text-wine">
      Escribe solo un número.
    </span>
  </div>
</template>
