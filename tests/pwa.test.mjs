import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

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
