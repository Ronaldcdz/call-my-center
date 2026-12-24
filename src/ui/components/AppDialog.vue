<script setup lang="ts">
/** A question that needs an answer before going on. */
defineProps<{ title: string }>()
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :close="false"
    :ui="{
      content: 'max-w-110 rounded-2xl ring-0 divide-y-0',
      header: 'px-5 pt-5 pb-0 min-h-0 sm:px-6',
      title: 'text-xl font-semibold text-ink',
      body: 'px-5 pt-2 pb-5 sm:px-6 sm:pt-2 sm:pb-6 text-ink',
      overlay: 'bg-ink/50',
    }"
  >
    <template #body><slot /></template>
  </UModal>
</template>
