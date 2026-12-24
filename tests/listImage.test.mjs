import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts, defineConcert } from '../src/events/index.ts'
import { createListImage, listImageLayout } from '../src/listImage.ts'
import { useGroup } from '../src/useGroup.ts'

test('one tall layout fits a mobile canvas without dropping rows or changing proportions', () => {
  for (const length of [1, 2, 3, 12, 13, 25, 58, 80, 100, 255]) {
    const { width, height, layoutHeight, rowHeight } = listImageLayout(length)
    assert.equal(layoutHeight, 550 + rowHeight * length)
    assert.ok(Math.abs(height - layoutHeight * width / 1080) < 1)
    assert.ok(width * height <= 15000000 && height <= 16000)
    if (length <= 50) assert.equal(width, 1080)
  }
})

test('an empty personal list cannot export a friend’s items', async () => {
  const concert = concerts[0]
  const plan = { concert, ...useGroup(concert.products) }
  plan.addPerson('小灯', { 4: 1 })
  await assert.rejects(createListImage(plan, '爱音'), /请先选择商品/)
  await assert.rejects(createListImage(plan, '爱音', AbortSignal.abort()), { name: 'AbortError' })
})

test('an empty group cannot export the excluded personal order', async () => {
  const concert = concerts[0]
  const plan = { concert, ...useGroup(concert.products) }
  plan.me.selection.restore({ 4: 1 })
  plan.includeMe.value = false
  await assert.rejects(createListImage(plan, '', undefined, 'group'), /请先选择商品/)
})

function recordImages(t, concert = concerts[0]) {
  const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: concert.currency, minimumFractionDigits: 0 })
  const plan = { concert, currency, ...useGroup(concert.products) }
  // Record the text sent to the canvas without depending on platform fonts or PNG encoders.
  const images = []
  const labels = []
  const ctx = {
    fillText(text) { labels.push(text) },
    measureText(text) { return { width: text.length * 20 } },
    fillRect() {}, beginPath() {}, rect() {}, fill() {}, drawImage() {},
    createLinearGradient() { return { addColorStop() {} } },
  }
  const canvas = {
    getContext: () => ctx,
    toBlob(callback, type) {
      images.push(labels.splice(0))
      callback(new Blob(['test'], { type }))
    },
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
  return { plan, currency, canvas, images }
}

test('standalone shows can share personal and group images without an edition or member colors', async t => {
  const show = defineConcert({ ...concerts[0], name: 'Live at the Park', edition: undefined, members: undefined })
  const { plan, images } = recordImages(t, show)
  plan.me.selection.restore({ 4: 1 })
  await createListImage(plan, '小林')
  await createListImage(plan, '小林', undefined, 'group')
  assert.ok(images[0].includes('物贩清单'))
  assert.ok(images[1].includes('代购汇总'))
  for (const page of images) assert.ok(page.includes(show.name))
})

test('a long show name wraps between words above the edition on the shared image', async t => {
  const show = defineConcert({ ...concerts[0], name: 'Live at the Park Summer Festival', edition: '午场' })
  const { plan, images } = recordImages(t, show)
  plan.me.selection.restore({ 4: 1 })
  await createListImage(plan, '小林')
  assert.deepEqual(images[0].slice(0, 3), ['Live at the Park', 'Summer Festival', '午场物贩清单'])
})

test('Kobe share images cover both merchandise dates in a single list', async t => {
  const { plan, images } = recordImages(t, concerts[1])
  plan.me.selection.restore({ 4: 1 })
  const file = await createListImage(plan, '爱音')
  assert.equal(file.name, 'mygo-9th-kobe-list.png')
  assert.ok(images[0].includes('神户站物贩清单'))
  assert.ok(images[0].includes('2026.11.14–15'))
})

test('one full run uses one share row but the original number of variants, units and prices', async t => {
  const { plan, currency, images } = recordImages(t)
  const goods = plan.concert.products.slice(0, 12)
  const quantities = Object.fromEntries(goods.map(p => [p.variants[0].id, 1]))
  for (const v of goods[1].variants) quantities[v.id] = 2
  assert.ok(plan.me.selection.restore(quantities))
  await createListImage(plan, '小林')
  assert.equal(images.length, 1)
  const [labels] = images
  assert.equal(labels.filter(text => text.startsWith('单价 ')).length, 12)
  assert.equal(labels.filter(text => text.startsWith('全5款 · 各2件')).length, 1)
  for (const text of ['16 款', '共10件', '单价 ' + currency.format(120), currency.format(1200),
    '全单合计  21 件', currency.format(plan.me.selection.total.value)]) assert.ok(labels.includes(text), text)
  assert.equal(plan.me.selection.lines.value.length, 16)
})

test('uneven full runs stay separate with one subtotal per variant on group shares', async t => {
  const { plan, currency, images } = recordImages(t)
  plan.me.selection.restore({ '2-1': 1, '2-2': 2 })
  plan.addPerson('朋友', { '2-3': 1, '2-4': 1, '2-5': 1 })
  await createListImage(plan, '小林', undefined, 'group')
  const [labels] = images
  const codes = labels.filter(text => /^2-\d$/.test(text))
  assert.deepEqual(codes, ['2-1', '2-2', '2-3', '2-4', '2-5'])
  assert.deepEqual(labels.filter(text => text.startsWith('×')), ['×1', '×2', '×1', '×1', '×1'])
  assert.equal(labels.filter(text => text.startsWith('单价 ')).length, 5)
  assert.ok(labels.includes(currency.format(240)) && labels.includes('合计  2 人 · 6 件'))
  assert.ok(!labels.some(text => text.includes('全5款')))
  assert.equal(labels.at(-1), currency.format(720))
})

test('PNG export captures only the initial personal order and its original currency', async t => {
  const { plan, currency, canvas, images } = recordImages(t)
  plan.addPerson('小灯', { 5: 1 })
  plan.me.selection.restore({ '12-2': 2 })
  const rendering = createListImage(plan, '爱音')
  plan.me.selection.restore({ 4: 1 })
  const file = await rendering
  const [labels] = images
  assert.equal(file.type, 'image/png')
  assert.equal(file.name, `${plan.concert.id}-list.png`)
  for (const text of ['爱音', '12-2', '×2', currency.format(100)]) assert.ok(labels.includes(text))
  for (const text of ['小灯', '04', '05', currency.format(120)]) assert.ok(!labels.includes(text))
  assert.equal(canvas.width, 0)
  assert.equal(canvas.height, 0)
})

test('group images show only the organizer’s name, even when their items are excluded', async t => {
  const { plan, currency, images } = recordImages(t)
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.addPerson('朋友甲', { 4: 2, '15-white-m': 1 }, '原始昵称')
  plan.addPerson('朋友乙', { 4: 1, '15-white-l': 1 })
  plan.addPerson('空清单')
  const file = await createListImage(plan, '本人昵称', undefined, 'group')
  assert.equal(file.name, `${plan.concert.id}-group-list.png`)
  assert.equal(file.type, 'image/png')
  const [all] = images
  for (const text of ['香港站代购汇总', '本人昵称', '合计  3 人 · 7 件', '×4', '单价 ' + currency.format(50), currency.format(200), currency.format(800)]) {
    assert.ok(all.includes(text), text)
  }
  assert.equal(all.filter(text => text === '04').length, 1)
  assert.ok(all.some(text => text.includes('白色 · M')))
  assert.ok(all.some(text => text.includes('白色 · L')))

  plan.includeMe.value = false
  await createListImage(plan, '新昵称', undefined, 'group')
  const friends = images[1]
  assert.ok(friends.includes('新昵称') && !friends.includes('本人昵称'))
  assert.ok(friends.includes('合计  2 人 · 5 件') && friends.includes('×3') && friends.includes(currency.format(630)))
  assert.ok(!friends.includes('05'))
  assert.doesNotMatch(images.flat().join(' '), /朋友甲|朋友乙|原始昵称|空清单|分配|#list=|https?:\/\//)
})

test('a long group export is one file from the original snapshot, even with an empty owner list', async t => {
  const { plan, currency, images } = recordImages(t)
  const items = Object.fromEntries(plan.concert.products.map(p => [p.variants[0].id, 1]))
  const friend = plan.addPerson('朋友甲', items)
  const { total, count } = plan.summary.value
  const alias = '同好-2345-6789-ABCD'
  const rendering = createListImage(plan, alias, undefined, 'group')
  plan.removePerson(friend.id)
  const file = await rendering
  assert.equal(file.name, 'mygo-9th-hk-group-list.png')
  assert.equal(images.length, 1)
  const [labels] = images
  assert.equal(labels.filter(text => text === '×1').length, count)
  assert.ok(labels.includes(alias) && !labels.includes('朋友甲'))
  assert.ok(!labels.some(text => text.includes(' 页')))
  assert.deepEqual(labels.slice(-2), [`合计  1 人 · ${count} 件`, currency.format(total)])
})

test('a scaled full-catalog export still draws all rows and the total on a single canvas', async t => {
  const { plan, currency, canvas, images } = recordImages(t, concerts[2])
  const quantities = Object.fromEntries(plan.concert.products.flatMap(p => p.variants.map((v, i) =>
    [v.id, i === 0 && p.variants.length > 1 && v.limit > 1 ? 2 : 1])))
  assert.ok(plan.me.selection.restore(quantities))
  const rows = Object.keys(quantities).length
  const { width, height, layoutHeight } = listImageLayout(rows)
  assert.ok(width < 1080)
  const scale = t.mock.fn()
  canvas.getContext().scale = scale
  await createListImage(plan, '小林')
  assert.deepEqual(scale.mock.calls.map(call => call.arguments), [[width / 1080, height / layoutHeight]])
  assert.equal(images.length, 1)
  assert.equal(images[0].filter(text => text.startsWith('单价 ')).length, rows)
  assert.deepEqual(images[0].slice(-2), [
    `全单合计  ${plan.me.selection.count.value} 件`, currency.format(plan.me.selection.total.value),
  ])
})
