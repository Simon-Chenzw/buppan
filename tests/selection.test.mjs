import test from 'node:test'
import assert from 'node:assert/strict'
import concert from '../src/events/mygo-9th-hk/event.json' with { type: 'json' }
import kobe from '../src/events/mygo-9th-kobe/event.json' with { type: 'json' }
import yokohama from '../src/events/mygo-9th-yokohama/event.json' with { type: 'json' }
import { useSelection } from '../src/useSelection.ts'

const products = concert.products
const byId = id => products.find(product => product.id === id)

test('each character has a separate cap and subtotal', () => {
  const cart = useSelection(products)
  const stand = byId('2')
  const [tomori, anon] = stand.variants
  for (let i = 0; i < 3; i++) cart.change(stand, tomori, 1)
  cart.change(stand, anon, 1)
  assert.equal(cart.canAdd(stand, tomori), false)
  assert.equal(cart.canAdd(stand, anon), true)
  assert.deepEqual(cart.lines.value.map(line => line.subtotal), [240, 120])
  assert.equal(cart.total.value, 360)
  assert.equal(cart.count.value, 3)
})

test('T-shirts share one limit across colours and sizes', () => {
  const cart = useSelection(products)
  const shirt = byId('15')
  const [whiteM, whiteL] = shirt.variants
  const blackXL = shirt.variants.at(-2)
  cart.change(shirt, whiteM, 1)
  cart.change(shirt, blackXL, 1)
  cart.change(shirt, whiteL, 1)
  assert.equal(cart.productCount(shirt), 2)
  assert.equal(cart.quantity(whiteL), 0)
  cart.change(shirt, whiteM, -1)
  assert.equal(cart.canAdd(shirt, whiteL), true)
})

test('singles and boxes are alternatives with independent prices and caps', () => {
  const cart = useSelection(products)
  const badge = byId('1')
  const [single, box] = badge.variants
  cart.change(badge, single, 1)
  cart.change(badge, box, 1)
  assert.equal(cart.total.value, 40)
  cart.change(badge, single, -1)
  for (let i = 0; i < 3; i++) cart.change(badge, box, 1)
  assert.equal(cart.quantity(box), 2)
  assert.equal(cart.canAdd(badge, single), false)
  assert.equal(cart.total.value, 400)
})

test('removal never produces a negative count or stale items', () => {
  const cart = useSelection(products)
  const band = byId('4')
  const [variant] = band.variants
  cart.change(band, variant, 1)
  assert.equal(cart.total.value, 50)
  cart.change(band, variant, -1)
  cart.change(band, variant, -1)
  assert.equal(cart.count.value, 0)
  assert.equal(cart.total.value, 0)
  assert.deepEqual(cart.lines.value, [])
})

test('snapshots store only variant counts and use current prices when restored', () => {
  const cart = useSelection(products)
  const band = byId('4')
  cart.change(band, band.variants[0], 1)
  const saved = cart.snapshot.value
  assert.deepEqual(saved, { 4: 1 })
  cart.clear()
  assert.deepEqual(cart.snapshot.value, {})
  assert.equal(cart.restore(saved), true)
  assert.equal(cart.total.value, 50)

  const mine = useSelection(kobe.products)
  const friend = useSelection(kobe.products)
  mine.restore({ 4: 2 })
  friend.restore({ 4: 3 })
  mine.clear()
  assert.equal(mine.total.value, 0)
  assert.equal(friend.total.value, 3630)
  assert.equal(cart.total.value, 50)
})

test('restoring a list drops missing or invalid variants and reapplies current limits', () => {
  const cart = useSelection(products)
  assert.equal(cart.restore({
    4: 9, 5: -1, 6: '1', 7: 0.5, 8: Infinity, removed: 1, '2-1': 3,
    '15-white-m': 1, '15-black-xl': 2, '1-single': 2, '1-box': 1,
  }), false)
  assert.deepEqual(cart.snapshot.value, {
    4: 2, '2-1': 2, '15-white-m': 1, '15-black-xl': 1, '1-single': 2,
  })
  assert.equal(cart.total.value, 900)
  assert.equal(cart.restore(cart.snapshot.value), true)
  for (const value of [null, [], 'invalid', { missing: undefined }]) {
    assert.equal(cart.restore(value), false)
    assert.equal(cart.total.value, 0)
  }
})

test('Kobe packs and boxes consume the same pack allowance', () => {
  const cart = useSelection(kobe.products)
  const badges = kobe.products.find(p => p.id === '6')
  const [pack, box] = badges.variants
  assert.equal(cart.restore({ '6-pack': 1, '6-box': 3 }), false)
  assert.deepEqual(cart.snapshot.value, { '6-pack': 1, '6-box': 2 })
  assert.equal(cart.total.value, 11550)
  assert.equal(cart.canAdd(badges, box), false)
  assert.equal(cart.canAdd(badges, pack), true)
  cart.change(badges, pack, -1)
  cart.change(badges, box, 1)
  assert.equal(cart.canAdd(badges, pack), false)
  assert.equal(cart.total.value, 16500)
})

test('Yokohama pack counts vary by product and unlisted limits stay shareable', () => {
  const cart = useSelection(yokohama.products)
  assert.equal(cart.restore({ '30-pack': 15, '30-box': 2, '32-pack': 6, '32-box': 2, '43-box': 3 }), true)
  assert.equal(cart.total.value, 45 * 550 + 18 * 1100 + 60 * 110)
  assert.equal(cart.restore({ '30-pack': 16, '30-box': 2, '43-pack': 1, '43-box': 3 }), false)
  assert.deepEqual(cart.snapshot.value, { '30-pack': 16, '30-box': 1, '43-pack': 1, '43-box': 2 })
  assert.equal(cart.restore({ 'protein-pack': 8, 'protein-box': 2, capsule: 256 }), false)
  assert.equal(cart.snapshot.value.capsule, 255)
  assert.equal(cart.restore(cart.snapshot.value), true)
})
