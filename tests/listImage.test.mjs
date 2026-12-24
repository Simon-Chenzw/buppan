import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts, defineConcert } from '../src/events/index.ts'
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

test('an empty group cannot export the excluded personal order', async () => {
  const concert = concerts[0]
  const plan = { concert, ...useGroup(concert.products) }
  plan.me.selection.restore({ 4: 1 })
  plan.includeMe.value = false
  await assert.rejects(createListImages(plan, '', undefined, 'group'), /请先选择商品/)
})

function recordImages(t, concert = concerts[0]) {
  const currency = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: concert.currency, minimumFractionDigits: 0 })
  const plan = { concert, currency, ...useGroup(concert.products) }
  // Record the text sent to the canvas without depending on platform fonts or PNG encoders.
  const pages = []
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
      pages.push(labels.splice(0))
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
  return { plan, currency, canvas, pages }
}

test('standalone shows can share personal and group images without an edition or member colors', async t => {
  const show = defineConcert({ ...concerts[0], name: 'Live at the Park', edition: undefined, members: undefined })
  const { plan, pages } = recordImages(t, show)
  plan.me.selection.restore({ 4: 1 })
  await createListImages(plan, '小林')
  await createListImages(plan, '小林', undefined, 'group')
  assert.ok(pages[0].includes('物贩清单'))
  assert.ok(pages[1].includes('代购汇总'))
  for (const page of pages) assert.ok(page.includes(show.name))
})

test('a long show name wraps between words above the edition on the shared image', async t => {
  const show = defineConcert({ ...concerts[0], name: 'Live at the Park Summer Festival', edition: '午场' })
  const { plan, pages } = recordImages(t, show)
  plan.me.selection.restore({ 4: 1 })
  await createListImages(plan, '小林')
  assert.deepEqual(pages[0].slice(0, 3), ['Live at the Park', 'Summer Festival', '午场物贩清单'])
})

test('Kobe share images cover both merchandise dates in a single list', async t => {
  const { plan, pages } = recordImages(t, concerts[1])
  plan.me.selection.restore({ 4: 1 })
  const [file] = await createListImages(plan, '爱音')
  assert.equal(file.name, 'mygo-9th-kobe-list-1.png')
  assert.ok(pages[0].includes('神户站物贩清单'))
  assert.ok(pages[0].includes('2026.11.14–15'))
})

test('PNG export captures only the initial personal order and its original currency', async t => {
  const { plan, currency, canvas, pages } = recordImages(t)
  plan.addPerson('小灯', { 5: 1 })
  plan.me.selection.restore({ '12-2': 2 })
  const rendering = createListImages(plan, '爱音')
  plan.me.selection.restore({ 4: 1 })
  const [file] = await rendering
  const [labels] = pages
  assert.equal(file.type, 'image/png')
  assert.equal(file.name, `${plan.concert.id}-list-1.png`)
  for (const text of ['爱音', '12-2', '×2', currency.format(100)]) assert.ok(labels.includes(text))
  for (const text of ['小灯', '04', '05', currency.format(120)]) assert.ok(!labels.includes(text))
  assert.equal(canvas.width, 0)
  assert.equal(canvas.height, 0)
})

test('group images show only the organizer’s name, even when their items are excluded', async t => {
  const { plan, currency, pages } = recordImages(t)
  plan.me.selection.restore({ 4: 1, 5: 1 })
  plan.addPerson('朋友甲', { 4: 2, '15-white-m': 1 }, '原始昵称')
  plan.addPerson('朋友乙', { 4: 1, '15-white-l': 1 })
  plan.addPerson('空清单')
  const [file] = await createListImages(plan, '本人昵称', undefined, 'group')
  assert.equal(file.name, `${plan.concert.id}-group-list-1.png`)
  assert.equal(file.type, 'image/png')
  const [all] = pages
  for (const text of ['香港站代购汇总', '本人昵称', '合计  3 人 · 7 件', '×4', '单价 ' + currency.format(50), currency.format(200), currency.format(800)]) {
    assert.ok(all.includes(text), text)
  }
  assert.equal(all.filter(text => text === '04').length, 1)
  assert.ok(all.some(text => text.includes('白色 · M')))
  assert.ok(all.some(text => text.includes('白色 · L')))

  plan.includeMe.value = false
  await createListImages(plan, '新昵称', undefined, 'group')
  const friends = pages[1]
  assert.ok(friends.includes('新昵称') && !friends.includes('本人昵称'))
  assert.ok(friends.includes('合计  2 人 · 5 件') && friends.includes('×3') && friends.includes(currency.format(630)))
  assert.ok(!friends.includes('05'))
  assert.doesNotMatch(pages.flat().join(' '), /朋友甲|朋友乙|原始昵称|空清单|分配|#list=|https?:\/\//)
})

test('every page of a group export uses the same snapshot, including when the owner list is empty', async t => {
  const { plan, currency, pages } = recordImages(t)
  const items = Object.fromEntries(plan.concert.products.map(p => [p.variants[0].id, 1]))
  const friend = plan.addPerson('朋友甲', items)
  const { total, count } = plan.summary.value
  const alias = '同好-2345-6789-ABCD'
  const rendering = createListImages(plan, alias, undefined, 'group')
  plan.removePerson(friend.id)
  const files = await rendering
  assert.equal(files.length, 3)
  assert.equal(pages.flat().filter(text => text === '×1').length, count)
  for (const [index, labels] of pages.entries()) {
    assert.ok(labels.includes(`第 ${index + 1} / 3 页`))
    assert.ok(labels.includes(alias) && !labels.includes('朋友甲'))
    assert.ok(labels.includes(`合计  1 人 · ${count} 件`))
    assert.equal(labels.at(-1), currency.format(total))
  }
})
