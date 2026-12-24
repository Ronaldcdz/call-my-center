import type { SupabaseClient, User } from '@supabase/supabase-js'
import { liveQuery } from 'dexie'
import { computed, ref } from 'vue'
import { forgetAll } from '@/data/repo'
import { OtherAccountError, pendingCount, syncOnce, UnlinkedError, unlink } from '@/sync/engine'
import { supabaseRemote } from '@/sync/remote'
import { forgetDraft } from './draft'
import { db, useHours } from './hours'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** Without these two the app has no accounts, and everything else works the same. */
const hasAccounts = Boolean(url && key)

const RETRY_FIRST = 2_000
const RETRY_LONGEST = 60_000
const CHECK_EVERY = 60_000

type SyncState = 'idle' | 'syncing' | 'offline' | 'failed'

const user = ref<Pick<User, 'id' | 'email'> | null>(null)
const syncState = ref<SyncState>('idle')
const lastSync = ref<Date | null>(null)
const pending = ref(0)
const problem = ref('')
/** Whether Google is set up in Supabase. Null until it is known. */
const googleReady = ref<boolean | null>(null)

/** What Google sent back in the address. Read now, because the router cleans it. */
const comingBack = new URLSearchParams(location.search)
const NOT_IN = 'No entraste con Google. Prueba otra vez.'

let client: Promise<SupabaseClient> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let retryIn = RETRY_FIRST

/** Loaded only by those who have an account or are about to: it is a big part of the app. */
function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) => {
    const created = createClient(url!, key!, {
      auth: { flowType: 'pkce', detectSessionInUrl: false },
    })
    created.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null
      const changed = next?.id !== user.value?.id
      user.value = next && { id: next.id, email: next.email }
      // The library must not be called from inside this function: it would wait for itself.
      if (next && changed) scheduleSync(0)
    })
    return created
  })
  return client
}

const usedBefore = () => Object.keys(localStorage).some((name) => /^sb-.+-auth-token$/.test(name))

/** Finishes signing in when the page opens because Google sent the person back. */
async function finishSignIn() {
  const code = comingBack.get('code')
  if (!code) {
    if (comingBack.has('error')) problem.value = NOT_IN
    return
  }
  try {
    const { error } = await (await getClient()).auth.exchangeCodeForSession(code)
    if (error) throw error
  } catch (error) {
    console.error(error)
    problem.value = NOT_IN
  }
}

function scheduleSync(delay: number) {
  clearTimeout(timer)
  timer = setTimeout(() => void runSync(), delay)
}

async function runSync(): Promise<void> {
  if (!user.value) return
  if (!navigator.onLine) {
    syncState.value = 'offline'
    return
  }
  const { id } = user.value
  try {
    syncState.value = 'syncing'
    const remote = supabaseRemote(await getClient())
    // One tab at a time, so two of them do not send the same thing.
    await navigator.locks.request('sync', async () => {
      if (user.value?.id === id) await syncOnce(db, remote, id)
    })
    syncState.value = 'idle'
    lastSync.value = new Date()
    problem.value = ''
    retryIn = RETRY_FIRST
  } catch (error) {
    if (error instanceof UnlinkedError || user.value?.id !== id) return
    if (error instanceof OtherAccountError) {
      problem.value =
        'Este equipo tiene los datos de otra cuenta. Entra con esa, o borra los datos de este equipo primero.'
      syncState.value = 'idle'
      await (await getClient()).auth.signOut({ scope: 'local' })
      return
    }
    console.error(error)
    syncState.value = navigator.onLine ? 'failed' : 'offline'
    scheduleSync(retryIn)
    retryIn = Math.min(retryIn * 2, RETRY_LONGEST)
  }
}

export function startAccount() {
  if (!hasAccounts) return
  if (usedBefore()) void getClient()
  void finishSignIn()
  liveQuery(() => pendingCount(db)).subscribe({
    next(count) {
      const more = count > pending.value
      pending.value = count
      if (more && user.value) scheduleSync(800)
    },
    error: console.error,
  })
  window.addEventListener('online', () => scheduleSync(0))
  window.addEventListener('offline', () => user.value && (syncState.value = 'offline'))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleSync(0)
  })
  setInterval(() => {
    if (document.visibilityState === 'visible' && syncState.value === 'idle') scheduleSync(0)
  }, CHECK_EVERY)
}

/** Asks Supabase if Google is on, so the button appears by itself once it is configured. */
async function checkGoogle() {
  if (!hasAccounts || googleReady.value !== null) return
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } })
    const settings = (await response.json()) as { external?: { google?: boolean } }
    googleReady.value = settings.external?.google === true
  } catch {
    // Without internet it is unknown; it is asked again the next time.
  }
}

export function useAccount() {
  const { refresh } = useHours()
  return {
    hasAccounts,
    user,
    syncState,
    lastSync,
    pending,
    problem,
    googleReady,
    checkGoogle,
    signedIn: computed(() => user.value !== null),
    syncNow: () => {
      retryIn = RETRY_FIRST
      return runSync()
    },

    async signInWithGoogle() {
      problem.value = ''
      const { error } = await (
        await getClient()
      ).auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${location.origin}/ajustes` },
      })
      if (error) problem.value = 'No se pudo abrir Google. Prueba otra vez en un momento.'
    },

    /** Leaves nothing on this device: the account has it. */
    async signOut() {
      clearTimeout(timer)
      await (await getClient()).auth.signOut({ scope: 'local' })
      forgetDraft()
      await forgetAll(db)
      syncState.value = 'idle'
      lastSync.value = null
      await refresh()
    },

    /** Deletes the account and what it kept. What is on this device stays. */
    async deleteAccount(): Promise<boolean> {
      const supabase = await getClient()
      const { error } = await supabase.rpc('delete_my_account')
      if (error) {
        console.error(error)
        return false
      }
      clearTimeout(timer)
      await supabase.auth.signOut({ scope: 'local' })
      await unlink(db)
      lastSync.value = null
      return true
    },
  }
}
