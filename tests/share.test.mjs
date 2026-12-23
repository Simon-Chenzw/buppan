import test from 'node:test'
import assert from 'node:assert/strict'
import { watch } from 'vue'
import { concerts } from '../src/events/index.ts'
import { decodeList, encodeList, sameList, shareLink } from '../src/share.ts'
import { useSelection } from '../src/useSelection.ts'

const [hongKong, day1, day2] = concerts
const items = { '1-box': 2, '2-1': 1, '15-black-xl': 2 }

test('anonymous snapshots round-trip without the sender URL query or old fragment', () => {
  const token = encodeList(hongKong, items)
  const url = shareLink('https://example.org/shop/?other=private#old', token)
  assert.equal(url, 'https://example.org/shop/#list=' + token)
  assert.match(token, /^[a-zA-Z0-9._-]+$/)
  for (const input of [url, token, new URL(url).hash, ' ' + url + '\n']) {
    const decoded = decodeList(input, concerts)
    assert.equal(decoded.concert, hongKong)
    assert.equal(decoded.name, '')
    assert.deepEqual(decoded.quantities, items)
    const cart = useSelection(decoded.concert.products)
    assert.equal(cart.restore(decoded.quantities), true)
    assert.equal(cart.total.value, 1000)
    assert.equal(cart.count.value, 5)
  }
})

test('the two Kobe days, packs and boxes and a Unicode sender survive sharing', () => {
  const order = { '6-pack': 10, '6-box': 2, '1-1': 1 }
  const name = '灯 🎧 + / #'
  for (const concert of [day1, day2]) {
    const decoded = decodeList(encodeList(concert, order, name), concerts)
    assert.equal(decoded.concert, concert)
    assert.equal(decoded.name, name)
    assert.deepEqual(decoded.quantities, order)
    assert.equal(useSelection(concert.products).restore(decoded.quantities), true)
  }
})

test('sharing depends on the catalog revision and stable variant IDs, not display order', () => {
  const token = encodeList(hongKong, items)
  const reordered = structuredClone(hongKong)
  reordered.products.reverse().forEach(p => p.variants.reverse())
  assert.equal(encodeList(reordered, items), token)
  assert.deepEqual(decodeList(token, [reordered]).quantities, items)
  reordered.catalogVersion++
  assert.throws(() => decodeList(token, [reordered]), /目录版本/)
  assert.throws(() => decodeList(token, [day1, day2]), /演出/)
})

test('reject truncated, incompatible, empty, oversized or invalid links', () => {
  const token = encodeList(hongKong, items)
  const prefix = token.slice(0, token.lastIndexOf('.') + 1)
  for (const bad of [
    '', 'https://example.org/#list=', token.slice(0, -1), token + '=', token + '.extra',
    '9' + token.slice(1), 'a'.repeat(4096), token.replace('..', '._w.'), token.replace('..', '.%20.'),
    prefix + 'A'.repeat(token.length - prefix.length),
  ]) assert.throws(() => decodeList(bad, concerts))
  for (const value of [{}, { 4: -1 }, { 4: 256 }, { 4: 0.5 }]) {
    assert.throws(() => encodeList(hongKong, value))
  }
})

test('the preview validates shared limits separately and a confirmed replacement writes once', () => {
  const cart = useSelection(hongKong.products)
  cart.restore({ 4: 1 })
  const writes = []
  watch(cart.snapshot, snapshot => writes.push(snapshot), { flush: 'sync' })
  for (const invalid of [{ 4: 3 }, { '1-single': 1, '1-box': 1 }, { '15-white-l': 2, '15-black-m': 1 }]) {
    const { quantities } = decodeList(encodeList(hongKong, invalid), concerts)
    assert.equal(useSelection(hongKong.products).restore(quantities), false)
  }
  assert.deepEqual(cart.snapshot.value, { 4: 1 })
  assert.equal(sameList(cart.snapshot.value, items), false)
  cart.restore(items)
  assert.deepEqual(writes, [items])
  const again = decodeList(encodeList(hongKong, items, 'another sender'), concerts)
  assert.equal(sameList(cart.snapshot.value, again.quantities), true)
  assert.equal(sameList(cart.snapshot.value, { ...items, '2-1': 2 }), false)
})
