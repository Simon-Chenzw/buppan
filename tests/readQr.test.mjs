import assert from 'node:assert/strict'
import { resolveObjectURL } from 'node:buffer'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { encodeQr } from '../src/qr.ts'
import { readImageQr, readVideoQr } from '../src/readQr.ts'
import { shareLink } from '../src/share.ts'

test('the camera reads a coloured personal QR from the centre of a wide frame', () => {
  const link = shareLink('https://buppan.gokoruri.com', concerts[0], { 4: 1 }, '小灯')
  const qr = encodeQr(link)
  const side = qr.size * 5
  const video = { videoWidth: 1280, videoHeight: 720, readyState: 0 }
  const canvas = { getContext: () => ({
    fillRect() {},
    drawImage(source, x, y, w, h) {
      assert.equal(source, video)
      assert.deepEqual([x, y, w, h], [280, 0, 720, 720])
    },
    getImageData(x, y, w, h) {
      assert.deepEqual([w, h], [640, 640])
      const data = new Uint8ClampedArray(w * h * 4).fill(255)
      const margin = Math.floor((w - side) / 2)
      for (let row = 0; row < side; row++) {
        for (let col = 0; col < side; col++) {
          if (qr.data[Math.floor(row / 5)][Math.floor(col / 5)]) {
            data.set([6, 116, 133], 4 * ((margin + row) * w + margin + col))
          }
        }
      }
      return { data }
    },
  }) }
  assert.equal(readVideoQr(video, canvas), undefined)
  video.readyState = 4
  assert.equal(readVideoQr(video, canvas), link)
})

test('image import bounds its work on long posters and releases the canvas and URL', async t => {
  t.after(() => {
    delete globalThis.Image
    delete globalThis.document
  })
  let url
  const calls = []
  const canvas = { getContext: () => ({
    fillRect() {},
    drawImage(image, x, y, w, h) { calls.push({ x, y, w, h }) },
    getImageData(x, y, w, h) {
      assert.ok(w * h <= 1280 * 1280)
      return { data: new Uint8ClampedArray(w * h * 4).fill(255) }
    },
  }) }
  globalThis.document = { createElement: () => canvas }
  globalThis.Image = class {
    naturalWidth = 1000
    naturalHeight = 15000
    set src(value) { url = value; this.onload() }
  }
  assert.equal(await readImageQr(new Blob()), undefined)
  assert.ok(calls[0].x > 0 && calls[0].y === 0 && calls[0].h < 2000)
  assert.equal(calls.at(-1).h, 15000)
  assert.equal(resolveObjectURL(url), undefined)
  assert.deepEqual([canvas.width, canvas.height], [0, 0])
})
