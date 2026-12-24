import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import event from '../src/events/mygo-9th-hk/event.json' with { type: 'json' }
import { limitText, matchesProduct } from '../src/catalog.ts'
import { concerts, defineConcert } from '../src/events/index.ts'

const { products } = event

test('show names keep all words and use the supplied edition without adding a suffix', () => {
  const name = 'Live at the Park'
  const show = defineConcert({ ...event, name, edition: '午场' })
  assert.equal(show.fullName, 'Live at the Park · 午场')
  assert.equal(show.imageCredit, event.imageCredit)
  const solo = defineConcert({ ...event, name, edition: undefined, members: undefined, imageCredit: undefined })
  assert.equal(solo.fullName, name)
  assert.equal(solo.edition, '')
  assert.deepEqual(solo.members, {})
  assert.equal(solo.imageCredit, undefined)
})

test('each event has one storage key, an unambiguous route, a theme and valid catalog assets', () => {
  assert.deepEqual(concerts.map(c => c.id), ['mygo-9th-hk', 'mygo-9th-kobe', 'mygo-9th-yokohama'])
  const paths = concerts.flatMap(c => [c.id, c.shareId])
  assert.equal(new Set(paths).size, paths.length)
  assert.equal(new Set(concerts.map(c => c.themeColor)).size, concerts.length)
  for (const concert of concerts) {
    assert.ok(concert.performances.length > 0)
    for (const show of concert.performances) assert.match(show.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.ok(Number.isSafeInteger(concert.catalogVersion) && concert.catalogVersion > 0)
    const files = [concert.cover, concert.artwork]
    const ids = new Set()
    for (const product of concert.products) {
      assert.equal(concert.sections.filter(s => s.series.includes(product.series)).length, 1)
      files.push(product.image, product.thumbnail.src)
      for (const variant of product.variants) {
        assert.ok(variant.id && !ids.has(variant.id), concert.id + ' / ' + variant.id)
        ids.add(variant.id)
        if (variant.image) files.push(variant.image)
      }
    }
    for (const path of files) assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path)
  }
})

test('Hong Kong lineup has 25 numbered products', () => {
  assert.equal(event.currency, 'HKD')
  assert.deepEqual(products.map(p => p.id), Array.from({ length: 25 }, (_, i) => String(i + 1)))
  for (const product of products) assert.ok(product.name && product.category && product.series, product.id)
})

// Numbered lines are in the order printed on the event's price sheets.
function checkJapan(concert, prices, boxes, sizes, characters) {
  assert.equal(concert.currency, 'JPY')
  const lineup = concert.products.filter(p => /^\d+$/.test(p.id))
  assert.equal(lineup.length, prices.length)
  lineup.forEach(({ id, variants, limit }, i) => {
    const label = concert.edition + ' #' + id
    assert.equal(id, String(i + 1))
    const packs = boxes[id]
    if (packs) {
      assert.equal(limit, packs * 3, label)
      assert.deepEqual(variants.map(v => [v.unit, v.price, v.units ?? 1]), [
        ['包', prices[i], 1], ['盒', prices[i] * packs, packs],
      ], label)
      return
    }
    for (const variant of variants) {
      assert.equal(variant.price, prices[i], label)
      assert.equal(variant.limit ?? limit, 3, label)
    }
    if (sizes[id]) assert.deepEqual(variants.map(v => v.size), sizes[id], label)
    if (characters.includes(Number(id))) {
      assert.deepEqual(variants.map(v => v.style), ['Tomori', 'Anon', 'Rāna', 'Soyo', 'Taki'], label)
      assert.ok(variants.every(v => v.image), label)
    }
    if (variants.length > 1) {
      assert.equal(limit, undefined, label)
      assert.deepEqual(variants.map(v => v.id), variants.map((_, i) => id + '-' + (i + 1)), label)
    }
  })
}

// https://x.com/Bushi_goods/status/2121152771118465122
test('both Kobe dates share the two main sheets and the capsule booth', () => {
  const kobe = concerts[1]
  assert.deepEqual(kobe.performances.map(p => p.date), ['2026-11-14', '2026-11-15'])
  checkJapan(kobe, [
    4400, 2420, 3300, 1210, 1760, 550, 1650, 660, 880, 1100, 6600, 990, 4400, 1760, 550, 1650, 550, 880,
    4950, 1650, 1000, 4400, 4400, 22000, 4400, 2750, 990, 990, 3300, 3960, 1650, 3630, 1870, 11000, 440, 110, 110,
  ], { 6: 10, 12: 5, 15: 10, 35: 12, 36: 20, 37: 20 }, {
    1: ['M', 'L', 'XL'], 11: ['L', 'XL'], 13: ['M', 'L', 'XL'],
    19: ['均码'], 22: ['L'], 23: ['均码'], 24: ['均码'],
  }, [5, 10, 14, 25, 33, 34])
  const capsules = kobe.products.find(p => p.id === '扭蛋')
  assert.deepEqual(capsules.variants.map(v => [v.price, v.unit]), [[600, '次'], [400, '次']])
  assert.match(capsules.note, /20 枚/)
  assert.equal(limitText(capsules), '')
})

// https://x.com/bang_dream_mygo/status/2078630982241124505
// https://x.com/Bushi_goods/status/2078296526456291577
test('Yokohama prices, variants and protein bar box bonus match the venue offers', () => {
  const yokohama = concerts[2]
  checkJapan(yokohama, [
    4400, 2420, 1210, 1760, 550, 1650, 550, 880, 3300, 1980, 1980, 4400, 1100, 2200,
    4400, 1650, 1650, 3850, 2420, 2420, 2200, 1650, 4950, 1760, 1760, 4400,
    440, 1430, 770, 550, 1100, 1100, 3300, 990, 990, 3300, 3960, 1650, 3630, 1870, 5500, 440, 110,
  ], { 5: 10, 27: 10, 29: 10, 30: 15, 32: 6, 42: 12, 43: 20 },
  { 1: ['M', 'L', 'XL'], 12: ['L', 'XL'] }, [4, 24, 25, 26, 33, 40])
  const protein = yokohama.products.find(p => p.id === '食品')
  assert.equal(limitText(protein), '每盒 8 包')
  assert.deepEqual(protein.variants.map(v => [v.price, v.bonus]), [[700, undefined], [5600, '主视觉明信片']])
  const capsules = yokohama.products.find(p => p.id === '扭蛋')
  assert.deepEqual(capsules.variants.map(v => [v.price, v.unit]), [[500, '次']])
  assert.equal(limitText(capsules), '')
})

test('cards use separate thumbnails and every character or colour has a full image', () => {
  const files = new Set()
  function checkImage(path) {
    assert.ok(path && existsSync(new URL(`../public${path}`, import.meta.url)), path)
    assert.ok(!files.has(path), `Unexpected shared image: ${path}`)
    files.add(path)
  }
  for (const product of products) {
    checkImage(product.image)
    checkImage(product.thumbnail.src)
    assert.ok(product.thumbnail.width > 0 && product.thumbnail.height > 0)
    const styles = new Map()
    for (const variant of product.variants) {
      if (!variant.style && !variant.image) continue
      if (styles.has(variant.style)) {
        assert.equal(variant.image, styles.get(variant.style), variant.id)
      } else {
        checkImage(variant.image)
        styles.set(variant.style, variant.image)
      }
    }
  }
})

// EUPD's three price sheets, in printed order (boxed prices checked separately).
// https://x.com/EUPD_official/status/2131237539654549608
const prices = [
  40, 120, 65, 50, 120, 140, 160, 240, 130,
  50, 50, 50, 50, 135, 240,
  110, 40, 90, 110, 40, 90, 70, 120, 140, 60,
]

test('prices, options and purchase limits match the Hong Kong posters', () => {
  const members = ['Tomori', 'Anon', 'Rāna', 'Soyo', 'Taki']
  for (const { id, variants, limit, exclusive } of products) {
    const number = Number(id)
    const label = `Product #${id}`
    const packaged = [1, 17, 20].includes(number)
    assert.equal(Boolean(exclusive), packaged, label)
    if (packaged) {
      assert.equal(limit, undefined, label)
      assert.deepEqual(variants.map(v => [v.unit, v.price, v.limit]), [
        ['枚', prices[number - 1], 10],
        ['盒', number === 1 ? 200 : 400, number === 1 ? 2 : 1],
      ], label)
      continue
    }

    for (const variant of variants) assert.equal(variant.price, prices[number - 1], label)
    if ([2, 3, 10, 11, 12, 16, 19, 22].includes(number)) {
      assert.equal(limit, undefined, label)
      const expected = members.map((name, i) => [`${id}-${i + 1}`, name, number < 16 ? 2 : 1])
      assert.deepEqual(variants.map(v => [v.id, v.style, v.limit]), expected, label)
      continue
    }

    const normalLimit = number < 16 ? 2 : 1
    assert.equal(limit, number === 25 ? 5 : normalLimit, label)
    for (const variant of variants) assert.equal(variant.limit, undefined, label)
    if (number === 15) {
      const shirts = ['白色', '黑色'].flatMap(color => ['M', 'L', 'XL', '2XL'].map(size => [color, size]))
      assert.deepEqual(variants.map(v => [v.style, v.size]), shirts, label)
    } else {
      assert.equal(variants.length, 1, label)
      if (number === 25) assert.equal(variants[0].unit, '枚', label)
    }
  }
})

test('search accepts the official label, common spellings and the printed number', () => {
  const ids = query => products.filter(product => matchesProduct(product, query)).map(p => p.id)
  assert.deepEqual(ids('亞加力立牌'), ['2', '16', '19'])
  assert.deepEqual(ids('亚克力立牌'), ids('亞加力立牌'))
  assert.deepEqual(ids('邮票磁贴'), ['3'])
  assert.deepEqual(ids('马口铁圆形徽章'), ['1'])
  assert.deepEqual(ids(' #02 '), ['2'])
  assert.deepEqual(ids('2-3'), ['2'])
  assert.deepEqual(ids('T恤'), ['15'])
  assert.equal(ids('Rana').length, 8)
})
