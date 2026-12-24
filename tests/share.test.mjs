import test from 'node:test'
import assert from 'node:assert/strict'
import { watch } from 'vue'
import { concerts } from '../src/events/index.ts'
import { decodeList, encodeList, listChecksum, sameList, shareLink } from '../src/share.ts'
import { useSelection } from '../src/useSelection.ts'

const [hongKong, kobe] = concerts
const items = { '1-box': 2, '2-1': 1, '15-black-xl': 2 }

const origin = 'https://buppan.gokoruri.com'
const kobeItems = { '6-pack': 10, '6-box': 2, '1-1': 1 }

// Exercise structural validation independently of corruption in transit.
function checkedToken(concert, payload) {
  const crc = listChecksum(concert, Uint8Array.from(payload))
  return Buffer.from([...payload, crc >> 8, crc & 0xff]).toString('base64url')
}

test('published paths start with the first performance’s local YYMM', () => {
  assert.equal(hongKong.shareId, '2701mygohk')
  assert.equal(kobe.shareId, '2611mygokb')
  assert.equal(concerts[2].shareId, '2607mygoyh')
  for (const concert of concerts) {
    assert.equal(concert.shareId.slice(0, 4), concert.performances[0].date.slice(2, 7).replace('-', ''))
    assert.match(concert.shareId.slice(4), /^[a-z][a-z0-9]*$/)
  }
})

test('production links use the custom domain and preview links stay on their own host', () => {
  const worker = 'https://buppan.simonchenzw.workers.dev'
  const preview = 'https://codex-pwa-buppan.simonchenzw.workers.dev'
  const link = shareLink(origin, hongKong, items)
  assert.equal(shareLink(worker, hongKong, items), link)
  assert.equal(shareLink(preview, hongKong, items), link.replace(origin, preview))
  assert.equal(shareLink(origin + '/shop/?other=private#old', hongKong, items), link)
  assert.deepEqual(decodeList(link, concerts, kobe), { concert: hongKong, name: '', quantities: items })
})

test('the fragment holds only sender, quantities and CRC-16, without event or version fields', () => {
  // CRC-16/CCITT-FALSE of the path and sorted IDs (NUL separators), then 03 e781af 0300014302440a.
  const link = shareLink(origin, kobe, kobeItems, '灯')
  assert.equal(link, origin + '/event/2611mygokb#list=A-eBrwMAAUMCRAp_sQ')
  assert.deepEqual(decodeList(link, concerts), { concert: kobe, name: '灯', quantities: kobeItems })
  const alias = '同好-W7Y5-YMCJ-HP7J'
  const token = encodeList(kobe, kobeItems, alias)
  assert.equal(Buffer.from(token, 'base64url').length, 8 + 7 + 2)
  assert.equal(shareLink(origin, kobe, kobeItems, alias).length, 73)
  assert.deepEqual(decodeList(token, concerts, kobe), { concert: kobe, name: alias, quantities: kobeItems })
})

test('a link selects its own event and a bare code needs the correct active event', () => {
  const token = encodeList(kobe, kobeItems, '灯')
  const path = '/event/2611mygokb'
  const hash = '#list=' + token
  const expected = { concert: kobe, name: '灯', quantities: kobeItems }
  for (const url of [origin + path + hash, path + hash, '  ' + origin + path + '/?from=qr' + hash + '\n']) {
    assert.deepEqual(decodeList(url, concerts, hongKong), expected)
  }
  for (const input of [token, hash]) {
    assert.deepEqual(decodeList(input, concerts, kobe), expected)
    assert.throws(() => decodeList(input, concerts), /演出/)
    assert.throws(() => decodeList(input, concerts, hongKong), /校验失败/)
  }
  assert.throws(() => decodeList('/event/2701mygohk' + hash, concerts, kobe), /校验失败/)
  for (const other of ['/', '/event/unknown', '/event/k1', '/event/2611mygokb/shop']) {
    assert.throws(() => decodeList(origin + other + hash, concerts, kobe), /演出/)
  }
  const collision = { ...kobe, id: 'different' }
  assert.throws(() => decodeList(path + hash, [kobe, collision]), /演出/)
  assert.throws(() => decodeList(token, [kobe, collision], kobe), /演出/)
})

test('any single-bit change to the sender, items or checksum invalidates the order', () => {
  const bytes = Buffer.from(encodeList(hongKong, items, '灯'), 'base64url')
  for (let bit = 0; bit < bytes.length * 8; bit++) {
    const changed = Buffer.from(bytes)
    changed[bit >> 3] ^= 1 << (bit & 7)
    assert.throws(() => decodeList(changed.toString('base64url'), concerts, hongKong), /校验失败/)
  }
})

test('packed quantities round-trip at each width and reject truncation or nonzero padding', () => {
  const ids = hongKong.products.flatMap(p => p.variants.map(v => v.id))
  for (const max of [3, 4, 15, 16, 255]) {
    const counts = Object.fromEntries(ids.map((id, i) => [id, (i % max) + 1]))
    counts[ids.at(-1)] = max
    const token = encodeList(hongKong, counts)
    assert.deepEqual(decodeList(token, concerts, hongKong).quantities, counts)
    const payload = Buffer.from(token, 'base64url').subarray(0, -2)
    const truncated = checkedToken(hongKong, payload.subarray(0, -1))
    assert.throws(() => decodeList(truncated, concerts, hongKong), /清单链接无效/)
    if (max < 16) {
      payload[payload.length - 1] |= 0x80
      assert.throws(() => decodeList(checkedToken(hongKong, payload), concerts, hongKong), /清单链接无效/)
    }
  }
})

test('partial, duplicate, out-of-order and unknown item indexes are rejected even with valid CRC', () => {
  for (const data of [[2, 0, 1], [2, 1, 2, 1, 1], [2, 1, 2, 0, 1], [1, 67, 1], [1, 0, 0], [0, 3, 1]]) {
    const token = checkedToken(hongKong, [0, ...data])
    assert.throws(() => decodeList(token, concerts, hongKong), /清单链接无效/)
  }
})

test('anonymous and Unicode snapshots preserve names, pack sizes, prices and counts', () => {
  const cart = useSelection(hongKong.products)
  const decoded = decodeList(shareLink(origin, hongKong, items), concerts)
  assert.equal(cart.restore(decoded.quantities), true)
  assert.equal(cart.total.value, 1000)
  assert.equal(cart.count.value, 5)
  const name = '灯 🎧 + / #'
  const order = decodeList(shareLink(origin, kobe, kobeItems, name), concerts)
  assert.deepEqual(order, { concert: kobe, name, quantities: kobeItems })
  assert.equal(useSelection(kobe.products).restore(order.quantities), true)
})

test('catalog revision and display order do not affect the shared bytes', () => {
  const token = encodeList(hongKong, items)
  const reordered = structuredClone(hongKong)
  reordered.products.reverse().forEach(p => p.variants.reverse())
  reordered.catalogVersion++
  assert.equal(encodeList(reordered, items), token)
  assert.deepEqual(decodeList(token, [reordered], reordered).quantities, items)
})

test('a stale item index cannot silently select another product after a lineup expands', () => {
  const incomplete = { ...kobe, products: kobe.products.slice(0, 18) }
  const token = encodeList(incomplete, { '6-pack': 1 })
  assert.throws(() => decodeList(token, concerts, kobe), /校验失败/)
})

test('reject old versions, truncated, empty, oversized or invalid links', () => {
  const token = encodeList(hongKong, items)
  for (const bad of [
    '', origin + '/#list=', token.slice(0, -1), token + '=', token + '.extra', 'a'.repeat(4096),
    '2.2611mygokb.1.54Gv.AwABIQIiCg', '1.mygo-9th-hk.1..AAAA', 'A'.repeat(token.length),
    'https://[bad#list=' + token, 'javascript:alert(1)#list=' + token,
  ]) assert.throws(() => decodeList(bad, concerts, hongKong))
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
    const { quantities } = decodeList(encodeList(hongKong, invalid), concerts, hongKong)
    assert.equal(useSelection(hongKong.products).restore(quantities), false)
  }
  assert.deepEqual(cart.snapshot.value, { 4: 1 })
  assert.equal(sameList(cart.snapshot.value, items), false)
  cart.restore(items)
  assert.deepEqual(writes, [items])
  const again = decodeList(encodeList(hongKong, items, 'another sender'), concerts, hongKong)
  assert.equal(sameList(cart.snapshot.value, again.quantities), true)
  assert.equal(sameList(cart.snapshot.value, { ...items, '2-1': 2 }), false)
})
