import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanName, isDefaultName, profileName, randomName } from '../src/identity.ts'
import { concerts } from '../src/events/index.ts'
import { decodeList, encodeList } from '../src/share.ts'

test('a generated alias fits every show link and passes the stored-name check', () => {
  const alias = randomName()
  assert.ok(isDefaultName(alias))
  assert.equal(cleanName(alias), alias)
  for (const concert of concerts) {
    const token = encodeList(concert, { 4: 1 }, alias)
    assert.deepEqual(decodeList(token, concerts), { concert, name: alias, quantities: { 4: 1 } })
  }
  for (const value of [null, 123, '', '小灯', '同好-0000-1111-OOOO', '同好-ABCD-EFGH-']) {
    assert.equal(isDefaultName(value), false)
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
