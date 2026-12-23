import { reactive } from 'vue'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Shared across concerts. Switching shows must not discard a pending install prompt.
export const pwa = reactive({
  enabled: import.meta.env.PROD,
  installed: matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone,
  canInstall: false,
})

let prompt: InstallPrompt | undefined

export async function install() {
  if (!prompt) return false
  const request = prompt
  prompt = undefined
  pwa.canInstall = false
  try {
    await request.prompt()
    return true
  } catch {
    return false
  }
}

export function startPwa() {
  if (!pwa.enabled) return
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    prompt = event as InstallPrompt
    pwa.canInstall = true
  })
  window.addEventListener('appinstalled', () => {
    prompt = undefined
    pwa.canInstall = false
    pwa.installed = true
  })
}
