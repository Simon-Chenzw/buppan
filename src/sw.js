// Vite supplies same-origin files and their content revisions at build time.
const revisions = __PRECACHE__
const cacheName = 'buppan-static-v1'
const keys = new Map(Object.entries(revisions).map(([path, revision]) =>
  [path, new URL(path + '?rev=' + revision, self.location.origin).href]))

async function download(path) {
  const options = { redirect: 'error', integrity: 'sha256-' + revisions[path] }
  // An edge can serve the previous HTML or image with HTTP 200. Retry only that
  // file at a revision-specific URL and require the same integrity check.
  const response = await fetch(path, { ...options, cache: 'reload' }).catch(() => null)
  if (response?.ok) return response
  const retry = await fetch(path + '?rev=' + encodeURIComponent(revisions[path]), { ...options, cache: 'no-store' })
  if (!retry.ok) throw new Error('Unavailable offline asset: ' + path)
  return retry
}

async function prepare() {
  const cache = await caches.open(cacheName)
  const saved = new Set((await cache.keys()).map(request => request.url))
  const missing = [...keys].filter(([, key]) => !saved.has(key))
  // Limit concurrent downloads on mobile. A retry reuses every complete response.
  for (let i = 0; i < missing.length; i += 6) {
    await Promise.all(missing.slice(i, i + 6).map(async ([path, key]) => {
      await cache.put(key, await download(path))
    }))
  }
}

if (self.location.hostname.endsWith(__PREVIEW_SUFFIX__)) {
  // Old previews can still serve their cached HTML. Retire that worker on update
  // without downloading the catalog, reloading open tabs or touching IndexedDB.
  self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
  self.addEventListener('activate', event => event.waitUntil(Promise.all([
    caches.delete(cacheName),
    self.registration.unregister(),
  ])))
} else {
  // An incomplete install must leave the previous version usable.
  self.addEventListener('install', event => event.waitUntil(prepare()))
  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      const cache = await caches.open(cacheName)
      const keep = new Set(keys.values())
      const outdated = (await cache.keys()).filter(request => !keep.has(request.url))
      await Promise.all(outdated.map(request => cache.delete(request)))
      await self.clients.claim()
    })())
  })

  self.addEventListener('message', event => {
    if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting())
    if (event.data === 'CHECK_OFFLINE') {
      // The browser can evict cached assets independently of the registration.
      event.waitUntil(prepare().then(
        () => event.ports[0].postMessage(true),
        () => event.ports[0].postMessage(false),
      ))
    }
  })

  self.addEventListener('fetch', event => {
    const request = event.request
    const url = new URL(request.url)
    if (request.method !== 'GET' || url.origin !== self.location.origin) return
    const appPage = request.mode === 'navigate'
      && /^\/(?:event\/[\w-]+(?:\/(?:shop|cart))?\/?|shop\/?|cart\/?|index\.html)?$/.test(url.pathname)
    const key = keys.get(appPage ? '/' : url.pathname)
    if (!key) return
    event.respondWith(caches.match(key, { cacheName }).catch(() => undefined).then(hit => hit || fetch(request)))
  })
}
