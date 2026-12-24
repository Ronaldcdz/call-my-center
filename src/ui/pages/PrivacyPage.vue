<script setup lang="ts">
import { useAccount } from '../account'

const { hasAccounts } = useAccount()
</script>

<template>
  <main
    class="mx-auto max-w-160 px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-12 leading-normal"
  >
    <RouterLink to="/" class="link inline-flex min-h-11 items-center">Volver a la app</RouterLink>
    <h1 class="mt-3 text-[28px]">Privacidad</h1>
    <h2 class="mt-6 text-lg">Sin cuenta</h2>
    <p class="mt-1">
      Todo lo que anotas se queda en tu equipo. Nadie más lo recibe, ni siquiera quien hizo la app.
    </p>
    <template v-if="hasAccounts">
      <h2 class="mt-6 text-lg">Con cuenta</h2>
      <p class="mt-1">
        Google nos dice tu nombre, tu correo y tu foto cuando entras. Con eso se crea tu cuenta. Tus
        horas, tu tarifa, tus fechas y tus notas se guardan en Supabase, el servicio que las lleva
        de un equipo a otro. Las reglas de la base solo dejan que cada cuenta vea lo suyo. Quien
        administra la app tiene acceso a esa base para mantenerla.
      </p>
      <h2 class="mt-6 text-lg">Borrar tus datos</h2>
      <p class="mt-1">
        En Ajustes puedes borrar tu cuenta. Eso borra también todo lo que tenía guardado.
      </p>
    </template>
    <h2 class="mt-6 text-lg">Lo que no hacemos</h2>
    <p class="mt-1">No hay anuncios ni seguimiento, y no vendemos ni compartimos tus datos.</p>
  </main>
</template>
