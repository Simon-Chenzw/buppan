import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { createListImages, listImageLayout } from '../src/listImage.ts'
import { useGroup } from '../src/useGroup.ts'

test('image pages keep all variants in order and balance the last page', () => {
  assert.deepEqual(listImageLayout(0), [])
  for (let length = 1; length <= 100; length++) {
    const layout = listImageLayout(length)
    const rows = layout.map(page => page.end - page.start)
    assert.ok(Math.max(...rows) - Math.min(...rows) <= 1)
    let next = 0
    for (const { start, end, width, height } of layout) {
      assert.equal(start, next)
      assert.ok(end > start && end - start <= 12)
      assert.equal(width, 1080)
      assert.ok(height > 0 && height < 4096)
      next = end
    }
    assert.equal(next, length)
  }
})

test('an empty personal list cannot export a friend’s items', async () => {
  const concert = concerts[0]
  const plan = { concert, ...useGroup(concert.products) }
  plan.addPerson('小灯', { 4: 1 })
  await assert.rejects(createListImages(plan, '爱音'), /请先选择商品/)
  await assert.rejects(createListImages(plan, '爱音', AbortSignal.abort()), { name: 'AbortError' })
})

test('PNG export captures only the initial personal order and its original currency', async t => {
  const concert = concerts[0]
  const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'HKD', minimumFractionDigits: 0 })
  const plan = { concert, currency, ...useGroup(concert.products) }
  plan.addPerson('小灯', { 5: 1 })
  plan.me.selection.restore({ '12-2': 2 })

  // Record the text sent to the canvas without depending on platform fonts or PNG encoders.
  const labels = []
  const ctx = {
    fillText(text) { labels.push(text) },
    fillRect() {}, beginPath() {}, rect() {}, fill() {}, drawImage() {},
    createLinearGradient() { return { addColorStop() {} } },
  }
  const canvas = {
    getContext: () => ctx,
    toBlob(callback, type) { callback(new Blob(['test'], { type })) },
  }
  t.after(() => {
    delete globalThis.document
    delete globalThis.Image
  })
  globalThis.document = { createElement: () => canvas }
  globalThis.Image = class {
    naturalWidth = 400
    naturalHeight = 400
    set src(_) { queueMicrotask(() => this.onload()) }
  }
  const rendering = createListImages(plan, '爱音')
  plan.me.selection.restore({ 4: 1 })
  const [file] = await rendering
  assert.equal(file.type, 'image/png')
  assert.ok(file.name.endsWith('.png'))
  for (const text of ['爱音', '12-2', '×2', currency.format(100)]) assert.ok(labels.includes(text))
  for (const text of ['小灯', '04', '05', currency.format(120)]) assert.ok(!labels.includes(text))
  assert.equal(canvas.width, 0)
  assert.equal(canvas.height, 0)
})
