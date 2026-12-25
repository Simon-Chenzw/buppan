import test from 'node:test'
import assert from 'node:assert/strict'
import { watch } from 'vue'
import { concerts } from '../src/events/index.ts'
import { isDefaultName } from '../src/identity.ts'
import { useGroup } from '../src/useGroup.ts'

const [hk, kobe] = concerts
const band = hk.products.find(p => p.id === '4')

test('shopping for friends keeps drafts out of personal lists, totals and storage until confirmed', () => {
  const group = useGroup(hk.products)
  const writes = []
  const stop = watch(group.snapshot, value => writes.push(structuredClone(value)), { flush: 'sync' })
  group.me.selection.change(band, band.variants[0], 1)
  const guest = group.addPerson('  灯  ', { 4: 1, 5: 1 }, 'Tomori')
  const draft = group.createDraft(guest.name, guest)
  draft.selection.change(band, band.variants[0], 1)
  assert.equal(group.summary.value.total, 220)
  assert.equal(group.summary.value.warnings, 0)
  assert.equal(writes.length, 2)
  assert.equal(group.saveDraft(draft), guest.id)
  assert.equal(writes.length, 3)
  assert.equal(group.summary.value.warnings, 1)
  assert.equal(group.summary.value.total, 270)
  assert.equal(group.me.selection.total.value, 50)
  assert.deepEqual(writes[2].people[1].quantities, { 4: 2, 5: 1 })
  assert.equal(writes[2].people[1].source, 'Tomori')
  group.includeMe.value = false
  assert.equal(group.summary.value.total, 220)
  assert.equal(group.summary.value.warnings, 0)
  assert.equal(group.orders.value.length, 1)
  assert.deepEqual(group.me.selection.snapshot.value, { 4: 1 })
  assert.equal(writes.length, 4)
  stop()
})

test('manual orders are created only after selecting items and cannot overwrite an existing name', () => {
  const group = useGroup(hk.products)
  const draft = group.createDraft('立希')
  assert.equal(group.saveDraft(draft), undefined)
  draft.selection.change(band, band.variants[0], 1)
  assert.equal(group.people.value.length, 1)
  const id = group.saveDraft(draft)
  assert.ok(id)
  assert.equal(group.people.value.length, 2)
  assert.equal(group.saveDraft(draft), undefined)
  group.renamePerson(id, '立希 2')
  assert.equal(group.friends.value[0].name, '立希 2')
  const stale = group.createDraft('立希 2', group.friends.value[0])
  group.removePerson(id)
  assert.equal(group.saveDraft(stale), undefined)
  assert.equal(group.orders.value.length, 0)
})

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

test('edited and new drafts survive independently without changing original totals or personal items', () => {
  const group = useGroup(hk.products)
  const friend = group.addPerson('小灯', { 4: 1, 5: 1 })
  const old = group.snapshot.value
  const edit = group.createDraft(friend.name, friend)
  const fresh = group.createDraft('小海')
  assert.equal(group.saveDraft(edit), undefined)
  assert.equal(group.draftData.value, '[]')
  assert.equal(group.createDraft(friend.name, friend), edit)
  edit.selection.restore({ 4: 1, 5: 1, 6: 1 })
  fresh.selection.restore({ 4: 2 })
  assert.equal(group.summary.value.total, 170)
  assert.deepEqual(group.snapshot.value, old)
  const restored = useGroup(hk.products)
  restored.restoreGroup(old)
  assert.equal(restored.restoreDrafts(group.draftData.value), true)
  assert.equal(restored.hasDraft(friend.id), true)
  assert.equal(restored.hasNewDraft('小海'), true)
  assert.equal(restored.suggestName('小海'), '小海-2')
  const [a, b] = restored.pendingDrafts.value
  assert.equal(restored.draftConflict(a), false)
  assert.equal(restored.saveDraft(a), friend.id)
  assert.equal(restored.saveDraft(a), undefined)
  assert.equal(restored.summary.value.total, 310)
  assert.equal(restored.hasDraft(friend.id), false)
  assert.equal(restored.saveDraft(b) !== undefined, true)
  assert.equal(restored.summary.value.total, 410)
  assert.equal(restored.me.selection.count.value, 0)
  assert.equal(restored.draftData.value, '[]')
})

test('discard, undo and removing all items cannot accidentally erase a confirmed order', () => {
  const group = useGroup(hk.products)
  const friend = group.addPerson('小灯', { 4: 1 })
  const draft = group.createDraft(friend.name, friend)
  draft.selection.clear()
  assert.equal(group.saveDraft(draft), undefined)
  assert.equal(group.hasDraft(friend.id), true)
  assert.equal(group.summary.value.count, 1)
  draft.selection.change(band, band.variants[0], 1)
  assert.equal(group.hasDraft(friend.id), false)
  draft.selection.change(band, band.variants[0], 1)
  group.discardDraft(draft)
  assert.equal(group.saveDraft(draft), undefined)
  assert.equal(group.summary.value.count, 1)
  assert.equal(group.draftData.value, '[]')
})

test('a restored draft cannot overwrite a changed order, a missing friend or another person using its name', () => {
  const group = useGroup(hk.products)
  const friend = group.addPerson('小灯', { 4: 1 })
  const draft = group.createDraft(friend.name, friend)
  draft.selection.restore({ 4: 2 })
  const saved = group.draftData.value
  group.replacePerson(friend.id, { 5: 1 })
  group.restoreDrafts(saved)
  const [stale] = group.pendingDrafts.value
  assert.ok(group.draftConflict(stale))
  assert.equal(group.saveDraft(stale), undefined)
  assert.equal(group.summary.value.total, 120)
  group.removePerson(friend.id)
  assert.equal(group.draftData.value, '[]')
  group.addPerson('小灯', { 6: 1 })
  group.restoreDrafts(saved)
  assert.ok(group.draftConflict(group.pendingDrafts.value[0]))
  assert.equal(group.saveDraft(group.pendingDrafts.value[0]), undefined)
  assert.equal(group.summary.value.total, 140)
})

test('bad draft data is rejected without applying partial quantities or creating duplicate drafts', () => {
  const group = useGroup(hk.products)
  const valid = { id: '', name: '小灯', original: {}, quantities: { 4: 1 } }
  assert.equal(group.restoreDrafts('invalid'), false)
  assert.equal(group.restoreDrafts(JSON.stringify([null, { ...valid, quantities: { 4: 3 } },
    { ...valid, original: { retired: 1 } }, valid, valid])), false)
  assert.equal(group.pendingDrafts.value.length, 1)
  assert.equal(group.pendingDrafts.value[0].selection.count.value, 1)
  assert.equal(group.summary.value.count, 0)
})
