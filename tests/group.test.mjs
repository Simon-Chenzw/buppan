import test from 'node:test'
import assert from 'node:assert/strict'
import { watch } from 'vue'
import { concerts } from '../src/events/index.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe] = concerts
const band = hk.products.find(p => p.id === '4')

test('each edit saves a consistent roster and affects only the selected person', () => {
  const group = useGroup(hk.products)
  const me = group.current.value
  const writes = []
  const stop = watch(group.snapshot, value => writes.push(structuredClone(value)), { flush: 'sync' })
  me.selection.change(band, band.variants[0], 1)
  const guest = group.addPerson('  灯  ', { 4: 1, 5: 1 })
  assert.equal(group.current.value.name, '灯')
  assert.equal(group.summary.value.total, 220)
  group.current.value.selection.change(band, band.variants[0], 1)
  assert.equal(group.summary.value.warnings, 1)
  assert.equal(me.selection.total.value, 50)
  group.renamePerson(guest.id, '小灯')
  assert.equal(group.current.value.name, '小灯')
  assert.equal(group.current.value.selection.total.value, 220)
  group.selectPerson(me.id)
  group.current.value.selection.clear()
  assert.equal(group.summary.value.total, 220)
  assert.equal(group.summary.value.warnings, 0)
  group.removePerson(guest.id)
  stop()
  assert.deepEqual(group.snapshot.value, { activeId: 'me', people: [{ id: 'me', name: '我', quantities: {} }] })
  assert.deepEqual(writes.map(w => w.activeId), ['me', guest.id, guest.id, guest.id, 'me', 'me', 'me'])
  assert.ok(writes.every(w => w.people.some(p => p.id === w.activeId)))
  assert.deepEqual(writes[1].people[1].quantities, { 4: 1, 5: 1 })
})

test('protect the owner and reject ambiguous names and invalid imports', () => {
  const group = useGroup(hk.products)
  const guest = group.addPerson('立希', { 4: 1 })
  const before = group.snapshot.value
  for (const name of ['', '  ', '\u200b', 'A'.repeat(25), ' 我', '立希 ', 'a\u202eb']) {
    assert.ok(group.nameError(name))
    assert.equal(group.addPerson(name), undefined)
  }
  assert.equal(group.addPerson('灯', { 4: 3 }), undefined)
  group.selectPerson('missing')
  group.renamePerson('me', 'owner')
  group.renamePerson(guest.id, '我')
  group.removePerson('me')
  assert.deepEqual(group.snapshot.value, before)
  group.removePerson(guest.id)
  assert.equal(group.current.value.id, 'me')
  assert.equal(group.summary.value.total, 0)
})

test('restore an active empty member and keep independent rosters per concert', () => {
  const source = useGroup(hk.products)
  source.addPerson('灯', { 4: 2 })
  const empty = source.addPerson('立希')
  const restored = useGroup(hk.products)
  const other = useGroup(kobe.products)
  assert.equal(restored.restoreGroup(JSON.parse(JSON.stringify(source.snapshot.value))), true)
  assert.equal(restored.current.value.id, empty.id)
  assert.deepEqual(restored.snapshot.value, source.snapshot.value)
  assert.equal(restored.summary.value.total, 100)
  other.addPerson('灯', { '6-box': 1 })
  assert.equal(other.summary.value.total, 5500)
  assert.equal(restored.summary.value.total, 100)
  assert.equal(restored.current.value.selection.count.value, 0)
})

test('recheck limits per member on restore and skip invalid or duplicate entries', () => {
  const group = useGroup(hk.products)
  assert.equal(group.restoreGroup({
    activeId: 'gone',
    people: [
      { id: 'me', name: '我', quantities: { 4: 1 } },
      { id: 'a', name: '灯', quantities: { 4: 4, retired: 1 } },
      { id: 'a', name: '立希', quantities: { 5: 1 } },
      { id: 'b', name: '灯', quantities: { 5: 1 } },
    ],
  }), false)
  assert.equal(group.current.value.id, 'me')
  assert.equal(group.people.value.length, 2)
  assert.equal(group.summary.value.count, 3)
  assert.equal(group.summary.value.total, 150)
  assert.equal(group.summary.value.warnings, 1)
})
