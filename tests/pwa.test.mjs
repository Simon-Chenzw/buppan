import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { previewSuffix } from '../src/hosts.ts'

const origin = 'https://buppan.gokoruri.com'
const source = readFileSync('src/sw.js', 'utf8')
const digest = html => createHash('sha256').update(html).digest('base64')
const assets = { '/': digest('page'), '/assets/app.js': 'script', '/events/show/item.webp': 'photo' }

test('the app installs on the current origin with standard, maskable and iOS icons', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  const html = readFileSync('index.html', 'utf8')
  assert.match(html, /rel="manifest" href="\/manifest.webmanifest"/)
  assert.match(html, /rel="apple-touch-icon".*href="\/icons\/apple-touch-icon.png"/)
  assert.equal(manifest.display, 'standalone')
  assert.deepEqual([manifest.id, manifest.start_url, manifest.scope], ['/', '/', '/'])
  for (const [size, purpose] of [[192, 'any'], [512, 'any'], [512, 'maskable'], [180, 'apple']]) {
    const src = purpose === 'apple' ? '/icons/apple-touch-icon.png' :
      manifest.icons.find(i => i.purpose === purpose && i.sizes === size + 'x' + size)?.src
    const png = readFileSync('public' + src)
    assert.equal(png.readUInt32BE(16), size)
    assert.equal(png.readUInt32BE(20), size)
  }
})

// Simulate two workers sharing one cache while an older tab is still open.
function worker(revisions, saved = new Map(), unavailable = '', site = origin, html = 'page') {
  const notices = []
  const handlers = {}
  const fetched = []
  const cache = {
    keys: () => [...saved.keys()].map(url => ({ url })),
    put: (url, response) => saved.set(url, response),
    delete: request => saved.delete(request.url),
  }
  const self = {
    location: new URL(site),
    clients: {
      claim() {},
      matchAll: async () => ['/update/', '/shop'].map(path => ({
        url: origin + path, postMessage: data => notices.push([path, data.reason, data.path]),
      })),
    },
    addEventListener(type, handler) { handlers[type] = handler },
  }
  runInNewContext(source, {
    Response, crypto, TextEncoder, btoa, __OFFLINE_HTML__: html,
    self, URL, __PRECACHE__: revisions, __PREVIEW_SUFFIX__: previewSuffix,
    caches: { open: () => cache, match: async key => saved.get(key) },
    async fetch(url, options) {
      fetched.push(url)
      const { pathname: path, searchParams } = new URL(url, origin)
      assert.equal(options.integrity, 'sha256-' + revisions[path])
      assert.equal(options.redirect, 'error')
      if (searchParams.has('rev')) {
        assert.equal(searchParams.get('rev'), revisions[path])
        assert.equal(options.cache, 'no-store')
      }
      if (typeof unavailable === 'function') unavailable(url)
      return { ok: path !== unavailable, version: revisions[path] }
    },
  })
  function dispatch(type, data = {}) {
    let task
    const respond = promise => { task = promise }
    handlers[type]({ ...data, waitUntil: respond, respondWith: respond })
    return task
  }
  function get(path, mode = 'navigate', method = 'GET') {
    return dispatch('fetch', { request: { url: new URL(path, origin).href, mode, method } })
  }
  return { saved, fetched, dispatch, get, notices }
}

test('branch and version previews retire old workers without caching or intercepting requests', async () => {
  for (const prefix of ['codex-clear-storage', '5e8e819f']) {
    const handlers = {}
    const calls = []
    const self = {
      location: new URL('https://' + prefix + '-buppan.simonchenzw.workers.dev'),
      addEventListener(type, handler) { handlers[type] = handler },
      skipWaiting() { calls.push('skipWaiting') },
      registration: { unregister() { calls.push('unregister') } },
    }
    runInNewContext(source, {
      self, URL, __PRECACHE__: assets, __PREVIEW_SUFFIX__: previewSuffix,
      caches: { delete(name) { calls.push(name) } },
    })
    assert.deepEqual(Object.keys(handlers).sort(), ['activate', 'install'])
    await handlers.install({ waitUntil: task => task })
    await handlers.activate({ waitUntil: task => task })
    assert.deepEqual(calls, ['skipWaiting', 'buppan-static-v1', 'unregister'])
  }
})

test('the original production Workers hostname still supports offline use', async () => {
  const app = worker(assets, new Map(), '', 'https://buppan.simonchenzw.workers.dev')
  await app.dispatch('install')
  await app.dispatch('activate')
  assert.deepEqual(app.fetched, ['/assets/app.js', '/events/show/item.webp'])
  assert.equal(app.saved.size, Object.keys(assets).length)
})

test('offline navigation handles deep links and excludes private and third-party URLs from the cache', async () => {
  const app = worker(assets)
  await app.dispatch('install')
  await app.dispatch('activate')
  for (const path of ['/', '/shop', '/shop/?from=home',
    '/event/2701mygohk#list=private', '/event/2611mygokb/#list=private',
    '/event/2607mygoyh#list=private', '/event/mygo-9th-yokohama', '/event/mygo-9th-yokohama/shop',
    '/event/mygo-9th-hk', '/event/mygo-9th-kobe', '/event/mygo-9th-hk/add', '/event/mygo-9th-kobe/add/',
    '/event/mygo-9th-kobe/shop']) {
    assert.equal(await (await app.get(path)).clone().text(), 'page')
  }
  assert.equal((await app.get('/events/show/item.webp', 'no-cors')).version, 'photo')
  assert.equal(app.get('https://rates.example.org/'), undefined)
  assert.equal(app.get('/other'), undefined)
  assert.equal(app.get('/cart'), undefined)
  assert.equal(app.get('/event/mygo-9th-kobe/cart/'), undefined)
  assert.equal(app.get('/update/'), undefined)
  assert.equal(app.get('/event/mygo-9th-hk', 'no-cors'), undefined)
  assert.equal(app.get('/event/mygo-9th-hk/image.webp'), undefined)
  assert.equal(app.get('/shop', 'navigate', 'POST'), undefined)
  assert.deepEqual(app.fetched, ['/assets/app.js', '/events/show/item.webp'])
  assert.equal(app.saved.size, 3)
})

test('only a file rejected by integrity is retried at its revision-specific URL', async () => {
  const revisions = { ...assets, '/assets/app.js': 'stale+/=' }
  const app = worker(revisions, new Map(), url => {
    if (url === '/assets/app.js') throw new TypeError('Integrity check failed')
  })
  await app.dispatch('install')
  assert.deepEqual(app.fetched, ['/assets/app.js', '/events/show/item.webp', '/assets/app.js?rev=stale%2B%2F%3D'])
  assert.equal((await app.get('/assets/app.js')).version, revisions['/assets/app.js'])
  await app.dispatch('message', { data: 'CHECK_OFFLINE', ports: [{ postMessage: assert.ok }] })
  assert.equal(app.fetched.length, 3)
})

test('the embedded home page must match the build before it can be cached', async () => {
  const app = worker({ ...assets, '/': digest('different HTML') })
  await assert.rejects(app.dispatch('install'), error => error.cause.message === 'HTML integrity mismatch')
  assert.deepEqual(app.notices, [['/update/', 'asset', '/']])
  assert.ok(!app.fetched.includes('/'))
  assert.ok(![...app.saved.keys()].some(key => new URL(key).pathname === '/'))
})

test('only the online recovery page is told about a failed cache write', async () => {
  const saved = new Map()
  saved.set = () => { throw new DOMException('Storage full', 'QuotaExceededError') }
  const app = worker(assets, saved)
  await assert.rejects(app.dispatch('install'), /Unavailable offline asset/)
  assert.deepEqual(app.notices, [['/update/', 'space', '/assets/app.js']])
})

test('a failed upgrade preserves the last release and reuses unchanged images on retry', async () => {
  const old = worker(assets)
  await old.dispatch('install')
  const next = { ...assets, '/': digest('new-page'), '/assets/app.js': 'new-script' }
  const broken = worker(next, old.saved, '/assets/app.js', origin, 'new-page')
  await assert.rejects(broken.dispatch('install'), /Unavailable offline asset/)
  assert.deepEqual(broken.fetched, ['/assets/app.js', '/assets/app.js?rev=new-script'])
  assert.deepEqual(broken.notices, [['/update/', 'asset', '/assets/app.js']])
  assert.equal(await (await old.get('/shop')).clone().text(), 'page')
  assert.equal((await old.get('/assets/app.js')).version, 'script')
  const updated = worker(next, old.saved, '', origin, 'new-page')
  await updated.dispatch('install')
  assert.equal(await (await old.get('/')).clone().text(), 'page')
  assert.ok(![...broken.fetched, ...updated.fetched].includes('/events/show/item.webp'))
  await updated.dispatch('activate')
  assert.equal(await (await updated.get('/event/mygo-9th-kobe/shop')).text(), 'new-page')
  assert.equal(updated.saved.size, Object.keys(next).length)
})

test('a missing image can be repaired without reloading the whole catalog', async () => {
  const app = worker(assets)
  await app.dispatch('install')
  app.saved.delete([...app.saved.keys()].find(key => key.includes('item.webp')))
  app.fetched.length = 0
  let ready
  await app.dispatch('message', { data: 'CHECK_OFFLINE', ports: [{ postMessage(value) { ready = value } }] })
  assert.equal(ready, true)
  assert.deepEqual(app.fetched, ['/events/show/item.webp'])
})
