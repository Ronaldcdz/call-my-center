<script setup lang="ts">
import { onMounted } from 'vue'
import { useAccount } from '../account'

const { googleReady, checkGoogle, signInWithGoogle, problem } = useAccount()
onMounted(checkGoogle)
</script>

<template>
  <div>
    <button
      type="button"
      class="pill w-full border border-plum-500 bg-white text-ink not-disabled:hover:bg-haze"
      :disabled="!googleReady"
      :aria-describedby="googleReady ? undefined : 'google-note'"
      @click="signInWithGoogle"
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
        <path
          fill="#4285F4"
          d="M45.100 24.500c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800c-.5 2.700-2.100 5-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z"
        />
        <path
          fill="#34A853"
          d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.500-3.900-12.300-9H4.400v5.700C8 41.100 15.400 46 24 46z"
        />
        <path
          fill="#FBBC05"
          d="M11.700 28.200c-.4-1.300-.7-2.700-.7-4.200s.3-2.900.7-4.200v-5.700H4.400C2.900 17.100 2 20.400 2 24s.9 6.900 2.400 9.900l7.300-5.700z"
        />
        <path
          fill="#EA4335"
          d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300C34.900 4.200 29.900 2 24 2 15.400 2 8 6.900 4.400 14.100l7.300 5.700c1.800-5.100 6.600-9 12.300-9z"
        />
      </svg>
      Entrar con Google
    </button>
    <p v-if="!googleReady" id="google-note" class="mt-2 text-sm text-soft">
      {{
        googleReady === false
          ? 'Todavía no está disponible. Mientras tanto, todo funciona sin cuenta.'
          : 'Necesita internet.'
      }}
    </p>
    <p v-if="problem" role="alert" class="mt-2 text-sm font-semibold text-wine">{{ problem }}</p>
  </div>
</template>
