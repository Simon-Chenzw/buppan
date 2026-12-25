import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts } from '../src/events/index.ts'
import { purchaseImageLayout, renderPurchaseImage } from '../src/purchaseImage.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe] = concerts
function makePlan(concert = hk) {
  const currency = new Intl.NumberFormat('zh-CN', {
    style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
  })
  return { concert, currency, ...useGroup(concert.products) }
}

test('personal images ignore friends and the group inclusion switch', () => {
  const plan = makePlan()
  assert.deepEqual(purchaseImageLayout(plan, 'group').items, [])
  plan.addPerson('朋友甲', { 4: 2 })
  assert.deepEqual(purchaseImageLayout(plan, 'mine').items, [])
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.includeMe.value = false
  const mine = purchaseImageLayout(plan, 'mine')
  assert.equal(mine.scope, 'mine')
  assert.deepEqual(mine.items.map(i => [i.id, i.count]), [['4', 1], ['5', 1]])
  assert.equal(mine.orderTotal, 170)
  plan.includeMe.value = true
  assert.deepEqual(purchaseImageLayout(plan, 'mine'), mine)
})

test('group purchases combine variants without truncating over-limit quantities', () => {
  const plan = makePlan()
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.addPerson('朋友甲', { 4: 2 })
  plan.addPerson('朋友乙', { 4: 1, 6: 1 })
  const all = purchaseImageLayout(plan, 'group')
  assert.equal(all.scope, 'group')
  assert.deepEqual([all.orderCount, all.orderTotal], [6, 460])
  plan.includeMe.value = false
  const friends = purchaseImageLayout(plan, 'group')
  assert.deepEqual(friends.items.map(i => [i.code, i.count]), [['04', 3], ['06', 1]])
  assert.deepEqual([friends.orderCount, friends.orderTotal], [4, 290])
  assert.equal(plan.summary.value.warnings, 1)
})

test('only over-limit rows carry the counter rule and prices stay in the footer', () => {
  const plan = makePlan()
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.addPerson('朋友甲', { 4: 2 })
  const image = purchaseImageLayout(plan, 'group')
  assert.equal(image.orderTotal, 270)
  assert.equal(image.items[0].detail, '')
  assert.deepEqual(image.items.map(item => item.limit), ['限购 2 件', ''])
  assert.equal(purchaseImageLayout(plan, 'mine').items[0].limit, '')
  assert.equal('note' in image, false)
  assert.equal('total' in image, false)
  for (const item of image.items) {
    assert.equal('subtotal' in item || 'price' in item || 'warning' in item || 'allocations' in item, false)
  }
})

test('incompatible packages and shared shirt quantities annotate both affected rows', () => {
  const plan = makePlan()
  plan.me.selection.restore({ '1-single': 1, '15-white-m': 1, 4: 2 })
  plan.addPerson('朋友甲', { '1-box': 1, '15-black-xl': 2 })
  const image = purchaseImageLayout(plan, 'group')
  assert.deepEqual(image.items.map(item => item.limit), [
    '限购 10 枚 或 2 盒', '限购 10 枚 或 2 盒', '', '合计限购 2 件', '合计限购 2 件',
  ])
  let top = 0
  for (const item of image.items) {
    assert.equal(item.top, top)
    assert.equal(item.height, item.limit ? 180 : image.rowHeight)
    top += item.height
  }
  assert.equal(image.layoutHeight, top + 114)
})

test('printed codes, members, shirt sizes and packaging stay distinguishable', () => {
  const plan = makePlan()
  plan.me.selection.restore({ '12-2': 1, '15-white-m': 1, '15-black-2xl': 1 })
  const [badge, white, black] = purchaseImageLayout(plan, 'mine').items
  assert.equal(badge.code, '12-2')
  assert.equal(badge.detail, hk.members.Anon.name)
  assert.match(white.detail, /白色.*M/)
  assert.match(black.detail, /黑色.*2XL/)

  const japan = makePlan(kobe)
  japan.me.selection.restore({ '6-pack': 11 })
  japan.addPerson('朋友甲', { '6-box': 2 })
  const image = purchaseImageLayout(japan, 'group')
  assert.equal(image.show, 'MyGO!!!!! 9th LIVE · 神户站')
  assert.equal(image.id, 'mygo-9th-kobe')
  assert.deepEqual(image.items.map(i => [i.id, i.count]), [['6-pack', 11], ['6-box', 2]])
  assert.match(image.items[0].detail, /包/)
  assert.match(image.items[1].detail, /盒/)
  assert.ok(image.items.every(item => item.limit === '每盒 10 包，合计限购 30 包'))
  assert.equal(japan.summary.value.warnings, 1)
  assert.deepEqual([image.orderCount, image.orderTotal], [13, 17050])
})

test('a long purchase order keeps every item in order with one footer', () => {
  const plan = makePlan()
  const quantities = Object.fromEntries(hk.products.map(p => [p.variants[0].id, 1]))
  assert.ok(plan.me.selection.restore(quantities))
  plan.addPerson('朋友甲', { 4: 2, '12-2': 1 })
  const image = purchaseImageLayout(plan, 'group')
  const { lines, count, total } = plan.summary.value
  assert.deepEqual(image.items.map(i => i.id), lines.map(l => l.variant.id))
  assert.equal(image.items.length, 26)
  assert.equal(image.width, 1080)
  assert.equal(image.height, image.items.length * image.rowHeight + 114)
  assert.deepEqual([image.orderCount, image.orderTotal], [count, total])
  assert.equal(image.items.reduce((sum, item) => sum + item.count, 0), count)
})

test('only equally ordered complete sets merge after summing across buyers', () => {
  const plan = makePlan()
  const stand = hk.products.find(p => p.id === '2')
  const all = Object.fromEntries(stand.variants.map(v => [v.id, 1]))
  plan.me.selection.restore({ '2-1': 1, '2-2': 1 })
  plan.addPerson('甲', { '2-3': 1, '2-4': 1, '2-5': 1 })
  assert.deepEqual(purchaseImageLayout(plan, 'mine').items.map(i => i.code), ['2-1', '2-2'])
  const image = purchaseImageLayout(plan, 'group')
  assert.equal(image.items.length, 1)
  const [row] = image.items
  assert.deepEqual([row.code, row.detail, row.image, row.count], ['02', '全5款 · 各1件', stand.image, 5])
  assert.equal(row.limit, '')
  assert.deepEqual([image.orderCount, image.orderTotal], [5, 600])
  assert.equal(plan.summary.value.lines.length, 5)
  plan.addPerson('乙', { ...all, '2-4': 2 })
  const mixed = purchaseImageLayout(plan, 'group')
  assert.equal(mixed.items.length, 5)
  assert.deepEqual(mixed.items.map(i => [i.code, i.count]), [
    ['2-1', 2], ['2-2', 2], ['2-3', 2], ['2-4', 3], ['2-5', 2],
  ])
  assert.ok(mixed.items.every(i => !i.full))
  assert.deepEqual(mixed.items.map(i => i.limit), ['', '', '', '每款限购 2 件', ''])
  assert.deepEqual([mixed.orderCount, mixed.orderTotal], [11, 1320])
  assert.equal(row.count, 5)
  plan.addPerson('丙', { '2-1': 1, '2-2': 1, '2-3': 1, '2-5': 1 })
  const sets = purchaseImageLayout(plan, 'group')
  assert.deepEqual(sets.items.map(i => [i.detail, i.limit]), [['全5款 · 各3件', '每款限购 2 件']])
})

test('complete size runs state the sizes while different packages keep their own rows', () => {
  const plan = makePlan(kobe)
  plan.me.selection.restore({ '1-1': 1, '1-2': 1, '1-3': 1, '6-pack': 1, '6-box': 1 })
  const image = purchaseImageLayout(plan, 'mine')
  assert.deepEqual(image.items.map(i => [i.detail, i.count]), [['M/L/XL · 各1件', 3], ['单包', 1], ['整盒', 1]])
  assert.equal(image.orderCount, 5)
  plan.me.selection.restore({ '1-1': 1, '1-2': 2, '1-3': 1 })
  assert.deepEqual(purchaseImageLayout(plan, 'mine').items.map(i => [i.detail, i.count]),
    [['M', 1], ['L', 2], ['XL', 1]])
})

test('a draft changes future exports only after confirmation and leaves earlier snapshots intact', () => {
  const plan = makePlan()
  const friend = plan.addPerson('朋友甲', { 4: 1 })
  const draft = plan.createDraft(friend.name, friend)
  draft.selection.restore({ 5: 2 })
  const before = purchaseImageLayout(plan, 'group')
  plan.saveDraft(draft)
  assert.equal(purchaseImageLayout(plan, 'group').orderTotal, 240)
  assert.deepEqual(before.items.map(i => [i.id, i.count]), [['4', 1]])
  assert.equal(before.orderTotal, 50)
  assert.deepEqual(purchaseImageLayout(plan, 'mine').items, [])
})

test('one PNG marks only exceeded limits and shows the requested quantities and one final total', async t => {
  const plan = makePlan()
  plan.me.selection.restore({
    ...Object.fromEntries(hk.products.slice(0, 12).map(p => [p.variants[0].id, 1])),
    '2-2': 1, '2-3': 1, '2-4': 1, '2-5': 1,
  })
  plan.addPerson('朋友甲', { 4: 2, '12-2': 2 }, '原始昵称')
  const image = purchaseImageLayout(plan, 'group')
  assert.equal(image.items.length, 13)
  await assert.rejects(renderPurchaseImage(image, AbortSignal.abort()), { name: 'AbortError' })

  const labels = []
  const ctx = {
    fillText(text) { labels.push(text) },
    beginPath() {}, rect() {}, fill() {}, drawImage() {},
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
  const file = await renderPurchaseImage(image)
  assert.ok(file instanceof File)
  assert.equal(file.type, 'image/png')
  assert.equal(file.name, 'mygo-9th-hk-purchase-group.png')
  for (const item of image.items) {
    const quantity = item.full ? `共${item.count}件` : '×' + item.count
    assert.ok(labels.includes(item.code) && labels.includes(item.title) && labels.includes(quantity))
    if (item.detail) assert.ok(labels.includes(item.detail))
  }
  assert.equal(labels.at(-2), `合计 ${image.orderCount} 件`)
  assert.deepEqual(labels.filter(text => text.includes('HK$')), [plan.currency.format(plan.summary.value.total)])
  assert.deepEqual(labels.filter(text => text.includes('限购')), ['每单 · 限购 2 件'])
  assert.doesNotMatch([file.name, ...labels].join(' '), /本页|朋友甲|原始昵称|#list=|https?:\/\/|分单|赠|单价|小计|个人采购|合并采购|香港還想編/)
  assert.equal(canvas.height, 0)
})
