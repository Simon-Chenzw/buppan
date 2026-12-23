import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import event from '../src/events/mygo-9th-hk/event.json' with { type: 'json' }
import { matchesProduct } from '../src/catalog.ts'

const { products } = event

test('Hong Kong lineup has 25 numbered products and unique sellable variants', () => {
  assert.equal(event.currency, 'HKD')
  assert.deepEqual(products.map(p => p.id), Array.from({ length: 25 }, (_, i) => String(i + 1)))
  const ids = new Set()
  for (const product of products) {
    assert.ok(product.name && product.category && product.series, product.id)
    assert.equal(event.sections.filter(s => s.series.includes(product.series)).length, 1, product.id)
    for (const { id } of product.variants) {
      assert.ok(id && !ids.has(id), `Missing or duplicate variant ID on product ${product.id}`)
      ids.add(id)
    }
  }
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
