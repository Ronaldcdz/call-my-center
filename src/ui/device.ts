import { ref } from 'vue'

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true)

/** An iPad says it is a Mac, but only the iPad can be touched. */
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

export const installed = isStandalone()
export const isIphone = isApple()

const installEvent = ref<InstallEvent | null>(null)
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installEvent.value = event as InstallEvent
})
window.addEventListener('appinstalled', () => (installEvent.value = null))

export const useInstall = () => ({
  canInstall: installEvent,
  async install() {
    await installEvent.value?.prompt()
    installEvent.value = null
  },
})

/** Asks the browser not to clear the data to make room. It may say no, and nothing changes. */
export async function keepData() {
  try {
    await navigator.storage.persist()
  } catch {
    // Some browsers do not have it.
  }
}

export function downloadFile(name: string, content: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
