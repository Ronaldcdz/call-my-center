<script setup lang="ts">
import { ref } from 'vue'
import { useAccount } from '../account'
import { useSay } from '../actions'
import AppDialog from './AppDialog.vue'
import GoogleButton from './GoogleButton.vue'
import SyncNote from './SyncNote.vue'

const { user, pending, syncState, syncNow, signOut, deleteAccount } = useAccount()
const say = useSay()
const leaving = ref(false)
const deleting = ref(false)
const working = ref(false)
const failed = ref(false)

async function leave() {
  leaving.value = false
  await signOut()
}

async function removeAccount() {
  working.value = true
  failed.value = !(await deleteAccount())
  working.value = false
  if (failed.value) return
  deleting.value = false
  say('Cuenta borrada. Tus datos siguen en este equipo.')
}
</script>

<template>
  <section>
    <h2 class="mb-1.5 text-lg">Tu cuenta</h2>
    <template v-if="user">
      <p>
        Entraste como <strong class="break-all">{{ user.email }}</strong>
      </p>
      <SyncNote class="text-soft" />
      <div class="mt-3.5 grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          class="pill pill-line w-full"
          :disabled="syncState === 'syncing'"
          @click="syncNow"
        >
          Sincronizar ahora
        </button>
        <button type="button" class="pill pill-line w-full" @click="leaving = true">Salir</button>
      </div>
      <button type="button" class="link mt-2 min-h-11 text-wine!" @click="deleting = true">
        Borrar mi cuenta
      </button>
    </template>
    <template v-else>
      <p class="mb-3.5 text-soft">
        Es opcional. Con ella ves lo mismo en el celular y en la computadora. Al entrar, lo que ya
        anotaste aquí se sube a tu cuenta.
      </p>
      <GoogleButton />
    </template>

    <AppDialog v-model:open="leaving" title="¿Salir de tu cuenta?">
      <p v-if="pending" class="font-semibold text-wine">
        Hay {{ pending === 1 ? '1 cambio' : `${pending} cambios` }} sin subir. Si sales ahora, se
        pierden.
      </p>
      <p v-else>
        Tus datos se quitan de este equipo y quedan en tu cuenta. Vuelven cuando entres otra vez.
      </p>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="pill pill-line px-3" @click="leaving = false">Cancelar</button>
        <button type="button" class="pill pill-main px-3" @click="leave">
          {{ pending ? 'Salir igual' : 'Salir' }}
        </button>
      </div>
    </AppDialog>

    <AppDialog v-model:open="deleting" title="¿Borrar tu cuenta?">
      <p>
        Se borran tu cuenta y todo lo que guarda, también para tus otros equipos. No se puede
        deshacer. Lo que hay en este equipo se queda aquí.
      </p>
      <p v-if="failed" role="alert" class="mt-3 font-semibold text-wine">
        No se pudo borrar. Revisa tu internet y prueba otra vez.
      </p>
      <div class="mt-5 grid grid-cols-2 gap-2.5">
        <button type="button" class="pill pill-line px-3" @click="deleting = false">
          Cancelar
        </button>
        <button
          type="button"
          class="pill bg-wine px-3 text-white"
          :disabled="working"
          @click="removeAccount"
        >
          Borrar cuenta
        </button>
      </div>
    </AppDialog>
  </section>
</template>
