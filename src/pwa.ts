import { computed, reactive } from 'vue'
import { previewSuffix } from './hosts'
import { deleteOfflineFiles, openStorageChannel } from './storage'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Offline = 'unsupported' | 'preparing' | 'ready' | 'failed' | 'cleared'
type Update = 'idle' | 'checking' | 'current' | 'waiting' | 'applying' | 'reload' | 'failed'

const preview = location.hostname.endsWith(previewSuffix)

// Shared across concerts. Switching shows must not discard a pending install prompt.
export const pwa = reactive({
  enabled: import.meta.env.PROD && !preview,
  preview,
  online: navigator.onLine,
  offline: 'unsupported' as Offline,
  update: 'idle' as Update,
  dismissed: false,
  installed: matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & { standalone?: boolean }).standalone,
  canInstall: false,
})
export const updateReady = computed(() => (pwa.update === 'waiting' || pwa.update === 'reload')
  && (pwa.online || pwa.offline !== 'cleared'))

let prompt: InstallPrompt | undefined
let registration: ServiceWorkerRegistration | undefined
let lastCheck = 0
const offlineChanges = openStorageChannel('buppan-offline')
if (offlineChanges) offlineChanges.onmessage = ({ data }) => {
  if (data === 'cleared' || (data === 'ready' && pwa.offline === 'cleared')) pwa.offline = data
}

export async function clearOfflineCache() {
  await deleteOfflineFiles(caches)
  pwa.offline = 'cleared'
  offlineChanges?.postMessage('cleared')
}

function markReady() {
  if (pwa.offline === 'cleared') return
  pwa.offline = 'ready'
  offlineChanges?.postMessage('ready')
}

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

function observe(worker: ServiceWorker) {
  function changed() {
    if (worker.state === 'installing' && registration?.active) pwa.update = 'checking'
    if (worker.state === 'installed' && registration?.active) {
      pwa.dismissed = false
      pwa.update = 'waiting'
    }
    if (worker.state === 'activated') {
      markReady()
      if (pwa.update === 'checking') pwa.update = 'current'
    }
    if (worker.state === 'redundant' && pwa.update === 'checking') {
      pwa.update = 'failed'
      if (!registration?.active) pwa.offline = 'failed'
    }
  }
  worker.addEventListener('statechange', changed)
  changed()
}

function verify(worker: ServiceWorker) {
  const channel = new MessageChannel()
  const timeout = window.setTimeout(() => finish(false), 60000)
  function finish(ready: boolean) {
    clearTimeout(timeout)
    channel.port1.close()
    if (registration?.active !== worker || pwa.offline === 'cleared') return
    if (ready) markReady()
    else pwa.offline = 'failed'
  }
  channel.port1.onmessage = event => finish(event.data === true)
  worker.postMessage('CHECK_OFFLINE', [channel.port2])
}

export async function checkUpdates() {
  if (!pwa.enabled || pwa.update === 'checking' || pwa.update === 'applying' || pwa.update === 'reload') return
  lastCheck = Date.now()
  pwa.update = 'checking'
  if (pwa.offline !== 'ready') pwa.offline = 'preparing'
  try {
    if (!registration?.active) {
      // Re-registering a working offline app can stall while the browser checks the network.
      const existing = await navigator.serviceWorker.getRegistration('/')
      const reuse = existing?.active?.scriptURL === new URL('/sw.js', location.origin).href
      if (!reuse && !pwa.online) {
        pwa.offline = 'failed'
        pwa.update = 'idle'
        return
      }
      const reg = reuse ? existing : await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      registration = reg
      reg.addEventListener('updatefound', () => {
        if (reg.installing) observe(reg.installing)
      })
      if (reg.installing) observe(reg.installing)
      if (reg.active?.state === 'activating') observe(reg.active)
    }
    const { active } = registration
    if (active?.state === 'activated') {
      verify(active)
      if (pwa.online && !registration.waiting && !registration.installing) await registration.update()
    }
    if (registration.waiting && active) pwa.update = 'waiting'
    else if (!registration.installing) pwa.update = pwa.online ? 'current' : 'idle'
  } catch {
    pwa.update = 'failed'
    if (!registration?.active) pwa.offline = 'failed'
  }
}

export function applyUpdate() {
  if (pwa.update === 'reload') return location.reload()
  if (!registration?.waiting) return
  pwa.update = 'applying'
  registration.waiting.postMessage('APPLY_UPDATE')
}

async function retirePreviewWorker() {
  // The network can serve the new page before the old worker has updated itself.
  const previous = await navigator.serviceWorker.getRegistration('/')
  if (previous?.active?.scriptURL !== new URL('/sw.js', location.origin).href) return
  await previous.unregister()
  await deleteOfflineFiles(caches)
}

export function startPwa() {
  if (preview && 'serviceWorker' in navigator) {
    void retirePreviewWorker().catch(() => { /* Storage can be blocked in private browsing. */ })
  }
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
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return
  let controlled = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (pwa.update === 'applying') return location.reload()
    // Other tabs may have unsaved drafts. Only reload the tab that opted in.
    if (controlled) {
      pwa.dismissed = false
      pwa.update = 'reload'
    }
    controlled = true
  })
  window.addEventListener('offline', () => { pwa.online = false })
  window.addEventListener('online', () => {
    pwa.online = true
    if (pwa.offline !== 'cleared') void checkUpdates()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && pwa.online && pwa.offline !== 'cleared'
      && Date.now() - lastCheck > 3600000) void checkUpdates()
  })
  void checkUpdates()
}
