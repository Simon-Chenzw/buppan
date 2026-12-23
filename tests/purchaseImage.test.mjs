import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { purchaseImagePages, renderPurchaseImage } from '../src/purchaseImage.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe] = concerts
function makePlan(concert = hk) {
  const currency = new Intl.NumberFormat('zh-CN', {
    style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
  })
  return { concert, currency, ...useGroup(concert.products) }
}

test('personal pages ignore friends and the group inclusion switch', () => {
  const plan = makePlan()
  assert.deepEqual(purchaseImagePages(plan, 'group'), [])
  plan.addPerson('朋友甲', { 4: 2 })
  assert.deepEqual(purchaseImagePages(plan, 'mine'), [])
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.includeMe.value = false
  const [mine] = purchaseImagePages(plan, 'mine')
  assert.equal(mine.scope, 'mine')
  assert.deepEqual(mine.items.map(i => [i.id, i.count, i.subtotal]), [['4', 1, 50], ['5', 1, 120]])
  assert.equal(mine.total, 170)
  plan.includeMe.value = true
  assert.deepEqual(purchaseImagePages(plan, 'mine'), [mine])
})

test('group purchases combine variants without truncating over-limit quantities', () => {
  const plan = makePlan()
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.addPerson('朋友甲', { 4: 2 })
  plan.addPerson('朋友乙', { 4: 1, 6: 1 })
  const [all] = purchaseImagePages(plan, 'group')
  assert.equal(all.scope, 'group')
  assert.deepEqual([all.count, all.total], [6, 460])
  plan.includeMe.value = false
  const [friends] = purchaseImagePages(plan, 'group')
  assert.deepEqual(friends.items.map(i => [i.code, i.count, i.subtotal]), [['04', 3, 150], ['06', 1, 140]])
  assert.deepEqual([friends.count, friends.total], [4, 290])
  assert.ok(friends.items[0].warning)
  assert.equal(friends.items[1].warning, '')
})

test('gift notes use the full order and avoid promising a count for split purchases', () => {
  const plan = makePlan()
  plan.me.selection.restore({ 4: 1 })
  const [below] = purchaseImagePages(plan, 'mine')
  assert.ok(below.note.includes(plan.currency.format(150)))
  plan.addPerson('朋友甲', { 4: 1, 5: 1 })
  assert.match(purchaseImagePages(plan, 'group')[0].note, /透明卡 × 1/)
  plan.addPerson('朋友乙', { 4: 1 })
  const [split] = purchaseImagePages(plan, 'group')
  assert.match(split.note, /分单/)
  assert.doesNotMatch(split.note, /透明卡 ×/)
  const japan = makePlan(kobe)
  japan.me.selection.restore({ '6-box': 1 })
  assert.equal(purchaseImagePages(japan, 'mine')[0].note, '')
})

test('printed codes, members, shirt sizes and packaging stay distinguishable', () => {
  const plan = makePlan()
  plan.me.selection.restore({ '12-2': 1, '15-white-m': 1, '15-black-2xl': 1 })
  const [badge, white, black] = purchaseImagePages(plan, 'mine')[0].items
  assert.equal(badge.code, '12-2')
  assert.ok(badge.detail.includes(hk.members.Anon.name))
  assert.match(white.detail, /白色.*M/)
  assert.match(black.detail, /黑色.*2XL/)

  const japan = makePlan(kobe)
  japan.me.selection.restore({ '6-pack': 11 })
  japan.addPerson('朋友甲', { '6-box': 2 })
  const [page] = purchaseImagePages(japan, 'group')
  assert.deepEqual(page.items.map(i => [i.id, i.count]), [['6-pack', 11], ['6-box', 2]])
  assert.match(page.items[0].detail, /包/)
  assert.match(page.items[1].detail, /盒/)
  assert.ok(page.items.every(i => i.warning))
  assert.deepEqual([page.count, page.total], [13, 17050])
})

test('page totals reconcile to the full order with no gaps, duplicates or reordered variants', () => {
  const plan = makePlan()
  const quantities = Object.fromEntries(hk.products.map(p => [p.variants[0].id, 1]))
  assert.ok(plan.me.selection.restore(quantities))
  plan.addPerson('朋友甲', { 4: 2, '12-2': 1 })
  const pages = purchaseImagePages(plan, 'group')
  const { lines, count, total } = plan.summary.value
  assert.ok(pages.length > 1)
  assert.deepEqual(pages.flatMap(p => p.items.map(i => i.id)), lines.map(l => l.variant.id))
  for (const [index, page] of pages.entries()) {
    assert.deepEqual([page.index, page.pages], [index, pages.length])
    assert.equal(page.width, 1080)
    assert.ok(page.height > 0 && page.height < 4096)
    assert.ok(page.items.length > 0 && page.items.length <= 8)
    assert.equal(page.count, page.items.reduce((n, i) => n + i.count, 0))
    assert.equal(page.total, page.items.reduce((n, i) => n + i.subtotal, 0))
    assert.deepEqual([page.orderCount, page.orderTotal], [count, total])
  }
  assert.equal(pages.reduce((n, p) => n + p.count, 0), count)
  assert.equal(pages.reduce((n, p) => n + p.total, 0), total)
})

test('a draft changes future pages only after confirmation and leaves earlier snapshots intact', () => {
  const plan = makePlan()
  const friend = plan.addPerson('朋友甲', { 4: 1 })
  const draft = plan.createDraft(friend.name, friend)
  draft.selection.restore({ 5: 2 })
  const [before] = purchaseImagePages(plan, 'group')
  assert.equal(before.total, 50)
  plan.saveDraft(draft)
  assert.equal(purchaseImagePages(plan, 'group')[0].total, 240)
  assert.deepEqual(before.items.map(i => [i.id, i.count]), [['4', 1]])
  assert.equal(before.orderTotal, 50)
  assert.deepEqual(purchaseImagePages(plan, 'mine'), [])
})

test('PNG output contains merchandise but no private names or links and supports cancellation', async t => {
  const plan = makePlan()
  plan.addPerson('朋友甲', { '12-2': 2 }, '原始昵称')
  const [page] = purchaseImagePages(plan, 'group')
  await assert.rejects(renderPurchaseImage(page, AbortSignal.abort()), { name: 'AbortError' })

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
  const file = await renderPurchaseImage(page)
  assert.ok(file instanceof File)
  assert.equal(file.type, 'image/png')
  assert.match(file.name, /\.png$/)
  assert.ok(labels.join(' ').includes(page.items[0].title))
  assert.doesNotMatch([file.name, ...labels].join(' '), /朋友甲|原始昵称|#list=|https?:\/\//)
})
