<script setup lang="ts">
import { installed, isIphone, useInstall } from '../device'
import AppIcon from './AppIcon.vue'

const { canInstall, install } = useInstall()
</script>

<template>
  <section v-if="!installed && (isIphone || canInstall)">
    <h2 class="mb-1.5 text-lg">
      {{ isIphone ? 'Ponla en tu pantalla de inicio' : 'Instálala en este equipo' }}
    </h2>
    <template v-if="isIphone">
      <ol class="flex flex-col gap-3">
        <li class="flex items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-haze">
            <AppIcon name="share" />
          </span>
          <span>Toca <strong>Compartir</strong> en Safari. Si no lo ves, toca primero “…”.</span>
        </li>
        <li class="flex items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-haze">
            <AppIcon name="plus" />
          </span>
          <span>Elige <strong>Agregar a inicio</strong>.</span>
        </li>
        <li class="flex items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-haze">
            <AppIcon name="phone" />
          </span>
          <span>Ábrela siempre desde ese ícono.</span>
        </li>
      </ol>
      <p class="mt-3 text-sm text-soft">
        Hazlo antes de anotar: Safari y el ícono guardan los datos por separado, y Safari puede
        borrarlos si pasas 7 días sin abrirla.
      </p>
    </template>
    <template v-else>
      <p class="mb-3.5 text-soft">Se abre como cualquier otra app, también sin internet.</p>
      <button type="button" class="pill pill-line" @click="install">Instalar</button>
    </template>
  </section>
</template>
