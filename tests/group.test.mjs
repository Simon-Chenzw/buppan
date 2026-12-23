import test from 'node:test'
import assert from 'node:assert/strict'
import { concerts } from '../src/events/index.ts'
import { isDefaultName } from '../src/identity.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe] = concerts
const band = hk.products.find(p => p.id === '4')

test('protect the owner and reject ambiguous names and invalid replacements without losing originals', () => {
  const group = useGroup(hk.products)
  const guest = group.addPerson('立希', { 4: 1 })
  const before = group.snapshot.value
  for (const name of ['', '  ', '\u200b', 'A'.repeat(25), ' 我', '立希 ', 'a\u202eb']) {
    assert.ok(group.nameError(name))
    assert.equal(group.addPerson(name), undefined)
  }
  assert.equal(group.addPerson('灯', { 4: 3 }), undefined)
  assert.equal(group.replacePerson(guest.id, { 4: 3 }), false)
  assert.equal(group.replacePerson('me', { 4: 2 }), false)
  group.renamePerson('me', 'owner')
  group.renamePerson(guest.id, '我')
  group.removePerson('me')
  assert.deepEqual(group.snapshot.value, before)
  group.removePerson(guest.id)
  assert.equal(group.summary.value.total, 0)
})

test('new friends receive unused names, including when a default or long name is already taken', () => {
  const group = useGroup(hk.products)
  const first = group.suggestName()
  assert.ok(isDefaultName(first))
  group.addPerson(first)
  group.addPerson(first + '-2')
  assert.equal(group.suggestName(first), first + '-3')
  const long = 'A'.repeat(21) + '🎤!'
  group.addPerson(long)
  const proposed = group.suggestName(long)
  assert.equal(proposed, 'A'.repeat(21) + '-2')
  assert.equal(group.nameError(proposed), '')
  assert.equal(group.suggestName('我'), '我-2')
})

test('restore local nicknames, original senders and independent inclusion choices per event', () => {
  const source = useGroup(hk.products)
  source.me.selection.change(band, band.variants[0], 1)
  source.includeMe.value = false
  source.addPerson('灯', { 4: 2 }, 'Tomori')
  source.addPerson('立希')
  const restored = useGroup(hk.products)
  const other = useGroup(kobe.products)
  assert.equal(restored.restoreGroup(JSON.parse(JSON.stringify(source.snapshot.value))), true)
  assert.deepEqual(restored.snapshot.value, source.snapshot.value)
  assert.equal(restored.summary.value.total, 100)
  assert.equal(restored.orders.value.length, 1)
  assert.equal(restored.me.selection.count.value, 1)
  other.addPerson('灯', { '6-box': 1 })
  assert.equal(other.summary.value.total, 5500)
  assert.equal(other.includeMe.value, true)
  assert.equal(restored.summary.value.total, 100)
})

test('recheck limits per member on restore and skip invalid or duplicate entries', () => {
  const group = useGroup(hk.products)
  assert.equal(group.restoreGroup({
    includeMe: true,
    people: [
      { id: 'me', name: '我', quantities: { 4: 1 } },
      { id: 'a', name: '灯', quantities: { 4: 4, retired: 1 } },
      { id: 'a', name: '立希', quantities: { 5: 1 } },
      { id: 'b', name: '灯', quantities: { 5: 1 } },
    ],
  }), false)
  assert.equal(group.people.value.length, 2)
  assert.equal(group.summary.value.count, 3)
  assert.equal(group.summary.value.total, 150)
  assert.equal(group.summary.value.warnings, 1)
})
