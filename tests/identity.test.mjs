import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanName, decodeSender, encodeSender, isDefaultName, profileName, randomName } from '../src/identity.ts'

test('a generated alias uses eight bytes and passes the stored-name check', () => {
  const alias = randomName()
  assert.ok(isDefaultName(alias))
  assert.equal(cleanName(alias), alias)
  assert.equal(encodeSender(alias).length, 8)
  assert.deepEqual(decodeSender(encodeSender(alias)), { name: alias, length: 8 })
  for (const value of [null, 123, '', '小灯', '同好-0000-1111-OOOO', '同好-ABCD-EFGH-']) {
    assert.equal(isDefaultName(value), false)
  }
})

test('aliases use the high four bits as a tag and stop before the order bytes', () => {
  for (const [name, hex] of [
    ['同好-2222-2222-2222', '8000000000000000'],
    ['同好-2345-6789-ABCD', '800443214c74254b'],
    ['同好-ZZZZ-ZZZZ-ZZZZ', '8fffffffffffffff'],
  ]) {
    const bytes = encodeSender(name)
    assert.equal(Buffer.from(bytes).toString('hex'), hex)
    const payload = Uint8Array.of(0xff, ...bytes, 0xff).subarray(1)
    assert.deepEqual(decodeSender(payload), { name, length: 8 })
    assert.throws(() => decodeSender(payload.subarray(0, 7)))
  }
})

test('custom names use their normalized UTF-8 byte length, including empty names', () => {
  assert.deepEqual(encodeSender('e\u200b\u0301'), encodeSender('é'))
  for (const value of ['', ' 小灯 ', 'e\u0301 🎤', '灯'.repeat(24), '同好-0000-1111-OOOO']) {
    const name = cleanName(value)
    const utf8 = new TextEncoder().encode(name)
    const bytes = encodeSender(value)
    assert.deepEqual(bytes, Uint8Array.of(utf8.length, ...utf8))
    assert.deepEqual(decodeSender(Uint8Array.of(...bytes, 0xff)), { name, length: bytes.length })
  }
})

test('sender decoding rejects invalid tags, truncation, malformed UTF-8 and non-canonical names', () => {
  for (const bytes of [[], [2, 65], [1, 0xff]]) {
    assert.throws(() => decodeSender(Uint8Array.from(bytes)))
  }
  for (const tag of [73, 0x7f, 0x90, 0xff]) {
    assert.throws(() => decodeSender(Uint8Array.of(tag, ...new Uint8Array(255))))
  }
  for (const name of [' 小灯', '\ufeff灯', 'e\u0301', 'a\n', 'a'.repeat(25), '同好-2345-6789-ABCD']) {
    const raw = new TextEncoder().encode(name)
    assert.throws(() => decodeSender(Uint8Array.of(raw.length, ...raw)))
  }
})

test('blank and invisible usernames fall back to the same browser alias', () => {
  const alias = randomName()
  for (const blank of ['', '  ', '\u200b\u200d', '\t\u2067\u202e\ufeff', '\u0301']) {
    assert.equal(cleanName(blank) || alias, alias)
  }
  assert.equal(cleanName('  小\u202e灯\u2069\n '), '小灯')
  assert.equal(cleanName('e\u0301 🎤'), 'é 🎤')
  assert.equal(cleanName('🧑‍🎤'), '🧑‍🎤')
})

test('the username limit never leaves half an emoji in a link', () => {
  assert.equal(cleanName('灯'.repeat(23) + '🎸'), '灯'.repeat(23))
  assert.equal(cleanName('🎸'.repeat(13)), '🎸'.repeat(12))
})

test('profile and share edits distinguish a custom username from this browser’s default', () => {
  const alias = '同好-ABCD-EFGH-JKLM'
  for (const value of ['', '   ', '\u200b', alias, '  ' + alias + '  ']) {
    assert.equal(profileName(value, alias), '')
  }
  assert.equal(profileName('  小灯 🎧  ', alias), '小灯 🎧')
  assert.equal(profileName('同好-ABCD-EFGH-JKLN', alias), '同好-ABCD-EFGH-JKLN')
})
