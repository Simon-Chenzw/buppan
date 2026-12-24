import test from 'node:test'
import assert from 'node:assert/strict'
import { concerts } from '../src/events/index.ts'
import { giftProgress } from '../src/checkout.ts'
import { purchaseSummary } from '../src/purchase.ts'

const [hk, kobe] = concerts
function merge(concert, ...orders) {
  return purchaseSummary(concert.products, orders.map((quantities, i) => ({ id: String(i), quantities })))
}

test('merge in catalog order with allocations, totals and gifts calculated on one combined order', () => {
  const result = merge(hk, { 5: 1, 4: 1 }, {}, { 4: 1 })
  assert.deepEqual(result.lines.map(l => [l.variant.id, l.count, l.subtotal]), [['4', 2, 100], ['5', 1, 120]])
  assert.deepEqual(result.lines[0].allocations, [{ id: '0', count: 1 }, { id: '2', count: 1 }])
  assert.equal(result.count, 3)
  assert.equal(result.total, 220)
  assert.equal(result.warnings, 0)
  assert.equal(giftProgress(result.total, hk.gift).earned, 1)
  assert.deepEqual(merge(hk, {}, {}), { count: 0, total: 0, lines: [], warnings: 0 })
})

test('warn only on over-limit variants and count affected products once without reducing demand', () => {
  const result = merge(hk, { '2-1': 2, '2-2': 1, '2-3': 2 }, { '2-1': 1, '2-2': 1, '2-3': 1 })
  assert.deepEqual(result.lines.map(l => l.count), [3, 2, 3])
  assert.deepEqual(result.lines.map(l => !!l.warning), [true, false, true])
  assert.equal(result.warnings, 1)
  assert.equal(result.count, 8)
  assert.equal(result.total, 960)
})

test('flag incompatible packaging and a shared shirt limit across people, colours and sizes', () => {
  const result = merge(hk, { '1-single': 1, '15-white-m': 1 }, { '1-box': 1, '15-black-xl': 2 })
  assert.equal(result.warnings, 2)
  assert.equal(result.count, 5)
  assert.equal(result.total, 960)
  assert.deepEqual(result.lines.map(l => l.variant.id), ['1-single', '1-box', '15-white-m', '15-black-xl'])
  for (const line of result.lines.slice(0, 2)) assert.match(line.warning, /包装/)
  for (const line of result.lines.slice(2)) assert.match(line.warning, /限购 2 件/)
})

test('Kobe boxes consume packs for limits but stay separate for pricing and item counts', () => {
  assert.equal(merge(kobe, { '6-pack': 10 }, { '6-box': 2 }).warnings, 0)
  const result = merge(kobe, { '6-pack': 11 }, { '6-box': 2 })
  assert.equal(result.warnings, 1)
  assert.equal(result.count, 13)
  assert.equal(result.total, 17050)
  assert.deepEqual(result.lines.map(l => l.count), [11, 2])
  for (const line of result.lines) assert.match(line.warning, /31 包.*30 包/)
  assert.equal(giftProgress(result.total, kobe.gift), undefined)
})

test('Japanese booth offers keep capsule types and box-only gifts separate across buyers', () => {
  const capsules = merge(kobe, { 'capsule-vol4': 2 }, { 'capsule-frames': 3 })
  assert.deepEqual(capsules.lines.map(l => l.subtotal), [1200, 1200])
  assert.equal(capsules.total, 2400)
  const bars = merge(concerts[2], { 'protein-pack': 8, 'protein-box': 2 }, { 'protein-box': 1 })
  assert.equal(bars.total, 22400)
  assert.deepEqual(bars.lines.filter(l => l.variant.bonus).map(l => [l.variant.bonus, l.count]), [['主视觉明信片', 3]])
})
