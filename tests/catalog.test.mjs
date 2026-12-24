import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import event from '../src/events/mygo-9th-hk/event.json' with { type: 'json' }
import { matchesProduct } from '../src/catalog.ts'
import { concerts } from '../src/events/index.ts'

const { products } = event

test('each event has one storage key, an unambiguous route, a theme and valid catalog assets', () => {
  assert.deepEqual(concerts.map(c => c.id), ['mygo-9th-hk', 'mygo-9th-kobe'])
  const paths = concerts.flatMap(c => [c.id, ...(c.legacyIds ?? [])])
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

// Bushiroad's first Kobe lineup sheet, items 01–18.
// https://x.com/Bushi_goods/status/2121152771118465122/photo/2
test('both Kobe dates share the same JPY prices, sizes and per-order limits', () => {
  const [, kobe] = concerts
  assert.deepEqual(kobe.performances.map(p => p.date), ['2026-11-14', '2026-11-15'])
  assert.equal(kobe.currency, 'JPY')
  const prices = [4400, 2420, 3300, 1210, 1760, 550, 1650, 660, 880, 1100, 6600, 990, 4400, 1760, 550, 1650, 550, 880]
  assert.equal(kobe.products.length, prices.length)
  kobe.products.forEach(({ id, variants, limit }, i) => {
    assert.equal(id, String(i + 1))
    if (['6', '12', '15'].includes(id)) {
      const packs = id === '12' ? 5 : 10
      assert.equal(limit, packs * 3)
      assert.deepEqual(variants.map(v => [v.unit, v.price, v.units ?? 1]), [
        ['包', prices[i], 1], ['盒', prices[i] * packs, packs],
      ])
    } else {
      for (const variant of variants) {
        assert.equal(variant.price, prices[i])
        assert.equal(variant.limit ?? limit, 3)
      }
    }
    if (['1', '13'].includes(id)) assert.deepEqual(variants.map(v => v.size), ['M', 'L', 'XL'])
    if (id === '11') assert.deepEqual(variants.map(v => v.size), ['L', 'XL'])
  })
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
