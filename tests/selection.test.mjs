import test from 'node:test'
import assert from 'node:assert/strict'
import concert from '../src/events/mygo-9th-hk/event.json' with { type: 'json' }
import kobe from '../src/events/mygo-9th-kobe/event.json' with { type: 'json' }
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

test('Kobe packs and boxes consume the same pack allowance', () => {
  const cart = useSelection(kobe.products)
  const badges = kobe.products.find(p => p.id === '6')
  const [pack, box] = badges.variants
  cart.change(badges, pack, 1)
  for (let i = 0; i < 3; i++) cart.change(badges, box, 1)
  assert.equal(cart.quantity(box), 2)
  assert.equal(cart.total.value, 11550)
  assert.equal(cart.canAdd(badges, box), false)
  assert.equal(cart.canAdd(badges, pack), true)
  cart.change(badges, pack, -1)
  cart.change(badges, box, 1)
  assert.equal(cart.canAdd(badges, pack), false)
  assert.equal(cart.total.value, 16500)
})
