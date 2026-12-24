<script setup lang="ts">
import { computed, ref } from 'vue'
import { makeBackup, backupName, readBackup } from '@/data/backup'
import type { Snapshot } from '@/data/schema'
import { dateRange } from '@/domain/format'
import { useSay } from '../actions'
import { downloadFile } from '../device'
import { useHours } from '../hours'
import AppDialog from './AppDialog.vue'

defineProps<{ look?: string }>()

const { data, ready, replaceAll } = useHours()
const say = useSay()

const input = ref<HTMLInputElement>()
const problem = ref('')
const found = ref<Snapshot | null>(null)
const asking = computed({
  get: () => found.value !== null,
  set: (open) => {
    if (!open) found.value = null
  },
})

function summary({ days }: Snapshot): string {
  if (!days.length) return 'ningún día'
  const dates = days.map(({ date }) => date).sort()
  const count = days.length === 1 ? '1 día' : `${days.length} días`
  return `${count}, ${dateRange({ from: dates[0]!, to: dates.at(-1)! })}`
}

async function choose() {
  const file = input.value?.files?.[0]
  if (!file) return
  const result = readBackup(await file.text())
  input.value!.value = ''
  problem.value = result.ok ? '' : result.problem
  if (!result.ok) return
  // With nothing here yet there is nothing to ask about.
  if (ready.value && data.value.days.length) found.value = result.data
  else await restore(result.data)
}

async function restore(snapshot: Snapshot) {
  const before = data.value
  await replaceAll(snapshot)
  found.value = null
  say('Copia restaurada', () => replaceAll(before))
}
</script>

<template>
  <div>
    <button type="button" :class="look ?? 'pill pill-line w-full'" @click="input?.click()">
      Importar una copia
    </button>
    <input
      ref="input"
      type="file"
      accept="application/json,.json"
      class="hidden"
      aria-label="Archivo de la copia"
      @change="choose"
    />
    <p v-if="problem" role="alert" class="mt-2 text-sm font-semibold text-wine">{{ problem }}</p>

    <AppDialog v-model:open="asking" title="¿Reemplazar lo que tienes?">
      <template v-if="found">
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt class="text-soft">En la copia</dt>
          <dd>{{ summary(found) }}</dd>
          <dt class="text-soft">Aquí</dt>
          <dd>{{ summary(data) }}</dd>
        </dl>
        <p class="mt-3">
          Lo de la copia toma el lugar de lo que hay aquí.
          <button
            type="button"
            class="link"
            @click="downloadFile(backupName(new Date()), makeBackup(data, new Date()))"
          >
            Descargar primero lo de aquí
          </button>
        </p>
        <div class="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" class="pill pill-line px-3" @click="found = null">Cancelar</button>
          <button type="button" class="pill pill-main px-3" @click="restore(found)">
            Reemplazar
          </button>
        </div>
      </template>
    </AppDialog>
  </div>
</template>
