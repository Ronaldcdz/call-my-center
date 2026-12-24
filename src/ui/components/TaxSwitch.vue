<script setup lang="ts">
import { computed } from 'vue'
import { pesos, rd } from '@/domain/format'
import type { Taxes } from '@/domain/taxes'
import { useHours } from '../hours'

const props = defineProps<{ taxes: Taxes; dark?: boolean }>()

const { settings, saveSettings } = useHours()

const rows = computed(() => [
  { name: 'AFP', value: props.taxes.afp },
  { name: 'Seguro', value: props.taxes.sfs },
  { name: 'Impuestos', value: props.taxes.isr },
  ...(props.taxes.other ? [{ name: 'Otros', value: props.taxes.other }] : []),
])
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-3">
      <label for="taxes" class="cursor-pointer">
        <span class="block text-[15px] font-semibold">Descontar AFP, seguro e impuestos</span>
        <span class="block text-sm" :class="dark ? 'text-plum-200' : 'text-soft'">
          {{ settings.showTaxes ? 'Es un estimado.' : 'Ahora no están incluidos.' }}
        </span>
      </label>
      <USwitch
        id="taxes"
        :model-value="settings.showTaxes"
        :ui="{
          base: [
            'h-8 w-13 border-2',
            dark
              ? 'border-plum-200 data-[state=unchecked]:bg-transparent data-[state=checked]:border-pink data-[state=checked]:bg-pink'
              : 'border-soft data-[state=unchecked]:bg-white data-[state=checked]:border-plum-900',
          ].join(' '),
          thumb: [
            'size-5 shadow-none data-[state=unchecked]:translate-x-0.5 data-[state=checked]:translate-x-5.5',
            dark
              ? 'data-[state=checked]:bg-plum-900'
              : 'data-[state=unchecked]:bg-soft data-[state=checked]:bg-white',
          ].join(' '),
        }"
        @update:model-value="saveSettings({ showTaxes: $event })"
      />
    </div>
    <div v-if="settings.showTaxes" class="mt-2.5">
      <dl>
        <div
          v-for="row in rows"
          :key="row.name"
          class="flex justify-between gap-3 py-[3px] text-[15px]"
        >
          <dt>{{ row.name }}</dt>
          <dd class="font-semibold" :class="dark ? 'text-pink-light' : 'text-wine'">
            −{{ pesos(row.value) }}
          </dd>
        </div>
      </dl>
      <div class="mt-2.5 text-sm" :class="dark ? 'text-plum-200' : 'text-soft'">
        Te depositan aprox.
      </div>
      <div class="text-[26px] leading-tight font-semibold" data-testid="deposit">
        {{ rd(taxes.deposit) }}
      </div>
    </div>
  </div>
</template>
