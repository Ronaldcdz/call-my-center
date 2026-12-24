<script setup lang="ts">
// Drawn here instead of downloaded, so they also show without internet.
const ICONS = {
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
  calendar:
    'M6.5 5h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3M3.5 10h17M8 3v4M16 3v4',
  sliders:
    'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2M8 14.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 1 0 0-5.2',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5L5 19',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  share: 'M12 15V3M8 6.5L12 3l4 3.500M7 10H5.500v10.500h13V10H17',
  phone:
    'M8 2.500h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2M10.500 18.500h3',
  check: 'M4.500 12.500l5 5L19.500 7',
} as const

withDefaults(defineProps<{ name: keyof typeof ICONS; size?: number; weight?: number }>(), {
  size: 24,
  weight: 2,
})
</script>

<template>
  <svg
    aria-hidden="true"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="weight"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="shrink-0"
  >
    <path :d="ICONS[name]" />
  </svg>
</template>
