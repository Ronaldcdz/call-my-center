<script setup lang="ts">
import { ref } from 'vue'
import { backupName, makeBackup } from '@/data/backup'
import { forgetAll } from '@/data/repo'
import { useAccount } from '../account'
import { useSay } from '../actions'
import { downloadFile, installed, isIphone } from '../device'
import { forgetDraft } from '../draft'
import { db, useHours } from '../hours'
import AppDialog from './AppDialog.vue'
import ImportCopy from './ImportCopy.vue'

const { data, refresh } = useHours()
const { user } = useAccount()
const say = useSay()
const erasing = ref(false)

function download() {
  const now = new Date()
  downloadFile(backupName(now), makeBackup(data.value, now))
  say('Copia descargada')
}

async function erase() {
  erasing.value = false
  forgetDraft()
  await forgetAll(db)
  await refresh()
}
</script>

<template>
  <section>
    <h2 class="mb-1.5 text-lg">Tus datos</h2>
    <p class="text-soft">
      {{
        user
          ? 'Están en este equipo y en tu cuenta.'
          : 'Están solo en este equipo. Descarga una copia de vez en cuando.'
      }}
      <template v-if="!user && isIphone && !installed">
        Safari puede borrarlos si pasas 7 días sin abrir la app: agrégala a tu pantalla de inicio.
      </template>
    </p>
    <div class="mt-3.5 grid gap-2.5 sm:grid-cols-2">
      <button type="button" class="pill pill-line w-full" @click="download">
        Descargar una copia
      </button>
      <ImportCopy />
    </div>
    <button
      v-if="!user"
      type="button"
      class="link mt-2 min-h-11 text-wine!"
      @click="erasing = true"
    >
      Borrar todo de este equipo
    </button>

    <AppDialog v-model:open="erasing" title="¿Borrar todo de este equipo?">
      <p>
        Se borran tus días, tu tarifa y tus fechas. No se puede deshacer. Si quieres guardarlos,
        descarga una copia primero.
      </p>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="pill pill-line px-3" @click="erasing = false">Cancelar</button>
        <button type="button" class="pill bg-wine px-3 text-white" @click="erase">
          Borrar todo
        </button>
      </div>
    </AppDialog>
  </section>
</template>
