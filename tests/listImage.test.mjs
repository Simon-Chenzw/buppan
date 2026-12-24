import assert from 'node:assert/strict'
import test from 'node:test'
import { concerts, defineConcert } from '../src/events/index.ts'
import { imageOrder } from '../src/imageOrder.ts'
import { createListImage } from '../src/listImage.ts'
import { encodeQr } from '../src/qr.ts'
import { listImageLayout, right, textLeft, wrapText } from '../src/shareLayout.ts'
import { shareLink } from '../src/share.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe, yokohama] = concerts
const origin = 'https://buppan.gokoruri.com'
const mine = { '2-2': 2, ...Object.fromEntries(hk.products[9].variants.map(v => [v.id, 1])),
  '12-2': 1, '15-white-m': 1 }

function makePlan(concert = hk) {
  const currency = new Intl.NumberFormat('zh-CN', {
    style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
  })
  return { concert, currency, ...useGroup(concert.products) }
}

test('empty and aborted exports never fall back to another person’s selection', async () => {
  const plan = makePlan()
  plan.addPerson('小灯', { 4: 1 })
  await assert.rejects(createListImage(plan, '爱音'), /请先选择商品/)
  await assert.rejects(createListImage(plan, '爱音', AbortSignal.abort()), { name: 'AbortError' })
  plan.me.selection.restore({ 4: 1 })
  plan.friends.value = []
  plan.includeMe.value = false
  await assert.rejects(createListImage(plan, '', undefined, 'group'), /请先选择商品/)
})

test('one row per equally selected set, counting the original items and currency once', () => {
  const plan = makePlan()
  assert.ok(plan.me.selection.restore(mine))
  const { rows, count, total } = imageOrder(plan, 'mine')
  assert.deepEqual(rows.map(({ title, share }) => [title, share.detail, share.count]), [
    ['亚克力立牌', '千早爱音', 2], ['角色丝带挂饰', '全套', 1],
    ['奶茶角色刺绣徽章', '千早爱音', 1], ['T 恤', '白色 · M', 1],
  ])
  assert.equal(rows[1].share.colors.length, 5)
  assert.deepEqual([count, total], [9, 780])
  plan.addPerson('朋友', { '10-2': 1 })
  const ribbons = imageOrder(plan, 'group').rows.filter(r => r.title === '角色丝带挂饰')
  assert.deepEqual(ribbons.map(r => r.share.count), [1, 2, 1, 1, 1])
  assert.ok(ribbons.every(r => !r.full && r.share.colors.length === 1))
})

test('combined runs preserve sizes and packaging', () => {
  const plan = makePlan(kobe)
  plan.me.selection.restore({ '1-1': 1, '6-pack': 2 })
  plan.addPerson('朋友', { '1-2': 1, '1-3': 1, '6-box': 1 })
  const { rows } = imageOrder(plan, 'group')
  assert.deepEqual(rows.map(r => [r.share.detail, r.share.count]), [['M/L/XL', 1], ['单包', 2], ['整盒', 1]])
})

const measure = (value, size) => Array.from(value).length * size
test('the last row wraps within the same columns as the first and cannot move the QR', () => {
  const plan = makePlan()
  plan.me.selection.restore(mine)
  const { rows } = imageOrder(plan, 'mine')
  const title = '邮票风格磁石贴收藏卡纪念套装'
  const style = '全套 · 高松灯、千早爱音、要乐奈、长崎素世、椎名立希'
  const long = { ...rows[1], title, share: { ...rows[1].share, detail: style, count: 120 } }
  const layout = listImageLayout([long, ...rows, long], '小林的清单', 'HK$ 780', 49, 154, measure)
  const first = layout.items[0], last = layout.items.at(-1)
  assert.equal(first.top, layout.head)
  assert.equal(layout.head, 154 + layout.side + 12)
  assert.ok(last.titles.length > 1 && last.details.length > 1)
  assert.equal(last.titles.join(''), title)
  assert.equal(last.details.join('').replaceAll(' ', ''), style.replaceAll(' ', ''))
  assert.deepEqual(last.titles, first.titles)
  assert.deepEqual(last.details, first.details)
  assert.ok(last.mid + last.extent / 2 < layout.layoutHeight)
  for (const item of layout.items) {
    const room = right - textLeft - measure('120', 64) - 91
    assert.ok(item.titles.every(v => measure(v, 49) <= room))
    assert.ok(item.details.every(v => measure(v, 40) + item.swatchWidth <= room))
  }
})

test('line breaks preserve words and joined emoji', () => {
  assert.deepEqual(wrapText('Live at the Park Summer Festival', 16, v => v.length),
    ['Live at the Park', 'Summer Festival'])
  const width = v => v.replace(/\p{Script=Han}/gu, 'xx').length
  assert.deepEqual(wrapText('RiNG 会员证亚克力钥匙扣', 21, width),
    ['RiNG 会员证', '亚克力钥匙扣'])
  assert.deepEqual(wrapText('迷い星の下書き 文具套装', 10, v => v.length),
    ['迷い星の下書き', '文具套装'])
  assert.deepEqual(wrapText('🎧👩‍🎤🎸', 5, v => v.length), ['🎧', '👩‍🎤', '🎸'])
})

test('a single scaled canvas keeps all rows even for very long lists', () => {
  const plan = makePlan()
  plan.me.selection.restore({ '2-2': 1 })
  const row = imageOrder(plan, 'mine').rows[0]
  for (const n of [1, 2, 3, 25, 50, 58, 80, 100, 255]) {
    const view = listImageLayout(Array(n).fill(row), '小林的清单', 'HK$ 120', 49, 154, measure)
    assert.equal(view.items.length, n)
    assert.equal(view.layoutHeight, view.head + n * 228)
    assert.ok(Math.abs(view.height - view.layoutHeight * view.width / 1080) < 1)
    assert.ok(view.width * view.height <= 15000000 && view.height <= 16000)
    if (n <= 50) assert.equal(view.width, 1080)
  }
})

// Record text and the fallback square QR modules, independently of installed fonts.
function record(t) {
  const text = [], modules = [], labels = []
  const ctx = {
    fillText(value, x, y) { labels.push({ value, x, y }); text.push(value) },
    measureText(value) {
      return { width: value.length * 20, actualBoundingBoxAscent: 15, actualBoundingBoxDescent: 5 }
    },
    getTransform: () => ({ a: 1, d: 1 }),
    rect(x, y, w, h) { if (w === 1 && h === 1) modules.push([x, y]) },
    fillRect() {}, beginPath() {}, fill() {}, drawImage() {}, arc() {},
    save() {}, restore() {}, translate() {}, resetTransform() {}, scale() {},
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
  globalThis.document = { location: { origin: 'https://buppan.simonchenzw.workers.dev' }, createElement: () => canvas }
  globalThis.Image = class {
    naturalWidth = 400
    naturalHeight = 400
    set src(_) { queueMicrotask(() => this.onload()) }
  }
  const checkQr = link => {
    const expected = []
    encodeQr(link).data.forEach((row, y) => row.forEach((on, x) => { if (on) expected.push([x, y]) }))
    assert.deepEqual(modules, expected)
  }
  return { canvas, labels, text, checkQr }
}

test('the QR, total, and items come from the same personal snapshot', async t => {
  const { canvas, labels, text, checkQr } = record(t)
  const plan = makePlan()
  plan.me.selection.restore(mine)
  plan.addPerson('朋友', { 5: 1 })
  const rendering = createListImage(plan, '小林')
  plan.me.selection.restore({ 4: 1 })
  const file = await rendering
  assert.equal(file.type, 'image/png')
  assert.equal(file.name, 'mygo-9th-hk-list.png')
  checkQr(shareLink(origin, hk, mine, '小林'))
  for (const label of ['小林的清单', '香港站', '2027.01.03', '全套', '白色 · M']) assert.ok(text.includes(label))
  assert.deepEqual(text.filter(s => s.includes('HK$')), ['HK$ 780'])
  assert.deepEqual(labels.filter(l => l.x === right).map(l => l.value), ['2', '1', '1', '1'])
  assert.doesNotMatch(text.join(' '), /朋友|款|单价|扫码|应援手环|2-2/)
  assert.equal(canvas.width, 0)
  assert.equal(canvas.height, 0)
})

test('a group image keeps only the organizer name and links to the shop, even with no personal items', async t => {
  const { text, labels, checkQr } = record(t)
  const plan = makePlan(kobe)
  plan.me.selection.restore({ 2: 1 })
  plan.includeMe.value = false
  const friend = plan.addPerson('朋友甲', { '6-pack': 2 }, '原始昵称')
  plan.addPerson('朋友乙', { '6-pack': 1 })
  const rendering = createListImage(plan, '夏日汽水', undefined, 'group')
  plan.removePerson(friend.id)
  const file = await rendering
  assert.equal(file.name, 'mygo-9th-kobe-group-list.png')
  checkQr(origin + '/event/mygo-9th-kobe/shop')
  assert.ok(text.includes('夏日汽水的代购清单'))
  assert.ok(text.includes('神户站') && text.includes('2026.11.14–15'))
  assert.deepEqual(text.filter(s => s.includes('¥')), ['¥ 1,650'])
  assert.deepEqual(labels.filter(l => l.x === right).map(l => l.value), ['3'])
  assert.doesNotMatch(text.join(' '), /朋友甲|朋友乙|原始昵称|应援毛巾|#list=|https?:/)
})

test('no edition, missing art, optional member colours and a long show title still export', async t => {
  const { text } = record(t)
  const show = defineConcert({ ...hk, name: 'Live at the Park Summer Festival', edition: undefined,
    members: undefined, shareImage: undefined })
  globalThis.Image = class { set src(_) { queueMicrotask(() => this.onerror()) } }
  const plan = makePlan(show)
  plan.me.selection.restore({ '2-2': 1 })
  await createListImage(plan, '小林')
  assert.deepEqual(text.slice(0, 3), ['Live at the Park', 'Summer Festival', show.dateLabel])
  assert.ok(text.includes('暂无图片') && text.includes('Anon'))
})

test('a full catalog produces one PNG and one total', async t => {
  const { labels, text } = record(t)
  const plan = makePlan(yokohama)
  const quantities = Object.fromEntries(yokohama.products.flatMap(p => p.variants.map((v, i) =>
    [v.id, i === 0 && p.variants.length > 1 && v.limit > 1 ? 2 : 1])))
  assert.ok(plan.me.selection.restore(quantities))
  await createListImage(plan, '小林')
  assert.equal(labels.filter(l => l.x === right).length, Object.keys(quantities).length)
  assert.equal(text.filter(s => s.includes('¥')).length, 1)
})
