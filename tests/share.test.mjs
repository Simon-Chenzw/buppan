import test from 'node:test'
import assert from 'node:assert/strict'
import { watch } from 'vue'
import { concerts } from '../src/events/index.ts'
import { decodeList, encodeList, sameList, shareLink } from '../src/share.ts'
import { useSelection } from '../src/useSelection.ts'

const [hongKong, kobe] = concerts
const items = { '1-box': 2, '2-1': 1, '15-black-xl': 2 }

test('published event codes are stable and small orders have short share codes', () => {
  assert.deepEqual(concerts.map(c => c.shareId), ['hk', 'kb'])
  const codes = concerts.flatMap(c => [c.shareId, ...(c.legacyShareIds ?? [])])
  assert.equal(new Set(codes).size, codes.length)
  for (const concert of concerts) {
    assert.ok(encodeList(concert, { 4: 1 }).length <= 12)
  }
  assert.ok(encodeList(hongKong, items).length <= 18)
})

test('production handoffs use the custom domain while previews stay on their own origin', () => {
  const token = encodeList(hongKong, items)
  const production = 'https://buppan.gokoruri.com'
  const legacy = 'https://buppan.simonchenzw.workers.dev'
  const preview = 'https://codex-pwa-buppan.simonchenzw.workers.dev'
  assert.equal(shareLink(legacy, token), shareLink(production, token))
  assert.equal(shareLink(preview, token), preview + '/#list=' + token)
  assert.deepEqual(decodeList(legacy + '/#list=' + token, concerts).quantities, items)
})

test('previously shared links still resolve to their original concert and quantities', () => {
  const hk = '1.mygo-9th-hk.1..AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAA'
  assert.deepEqual(decodeList('#list=' + hk, concerts), { concert: hongKong, name: '', quantities: { 4: 1 } })
  for (const day of [1, 2]) {
    const path = 'mygo-9th-kobe-day' + day
    const original = '1.' + path + '.1.54Gv.AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgoAAAA'
    const compact = '2.k' + day + '.1.54Gv.AwABIQIiCg'
    for (const token of [original, compact]) {
      const decoded = decodeList('https://buppan.gokoruri.com/event/' + path + '#list=' + token, concerts)
      assert.equal(decoded.concert, kobe)
      assert.equal(decoded.name, '灯')
      assert.deepEqual(decoded.quantities, { '6-pack': 10, '6-box': 2, '1-1': 1 })
      assert.equal(encodeList(decoded.concert, decoded.quantities, decoded.name), '2.kb.1.54Gv.AwABIQIiCg')
      assert.throws(() => decodeList(token.slice(0, -2), concerts))
    }
  }
})

test('packed quantities round-trip at each width and reject truncation or nonzero padding', () => {
  const ids = hongKong.products.flatMap(p => p.variants.map(v => v.id))
  for (const max of [3, 4, 15, 16, 255]) {
    const counts = Object.fromEntries(ids.map((id, i) => [id, (i % max) + 1]))
    counts[ids.at(-1)] = max
    const token = encodeList(hongKong, counts)
    assert.deepEqual(decodeList(token, concerts).quantities, counts)
    const prefix = token.slice(0, token.lastIndexOf('.') + 1)
    const data = Buffer.from(token.slice(prefix.length), 'base64url')
    assert.throws(() => decodeList(prefix + data.subarray(0, -1).toString('base64url'), concerts))
    if (max < 16) {
      data[data.length - 1] |= 0x80
      assert.throws(() => decodeList(prefix + data.toString('base64url'), concerts))
    }
  }
})

test('partial, duplicate, out-of-order and unknown item indexes are rejected', () => {
  for (const data of [[2, 0, 1], [2, 1, 2, 1, 1], [2, 1, 2, 0, 1], [1, 67, 1], [1, 0, 0], [0, 3, 1]]) {
    assert.throws(() => decodeList('2.hk.1..' + Buffer.from(data).toString('base64url'), concerts))
  }
})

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

test('Kobe packs, boxes and a Unicode sender survive sharing', () => {
  const order = { '6-pack': 10, '6-box': 2, '1-1': 1 }
  const name = '灯 🎧 + / #'
  const decoded = decodeList(encodeList(kobe, order, name), concerts)
  assert.equal(decoded.concert, kobe)
  assert.equal(decoded.name, name)
  assert.deepEqual(decoded.quantities, order)
  assert.equal(useSelection(kobe.products).restore(decoded.quantities), true)
})

test('sharing depends on the catalog revision and stable variant IDs, not display order', () => {
  const token = encodeList(hongKong, items)
  const reordered = structuredClone(hongKong)
  reordered.products.reverse().forEach(p => p.variants.reverse())
  assert.equal(encodeList(reordered, items), token)
  assert.deepEqual(decodeList(token, [reordered]).quantities, items)
  reordered.catalogVersion++
  assert.throws(() => decodeList(token, [reordered]), /目录版本/)
  assert.throws(() => decodeList(token, [kobe]), /演出/)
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
