import assert from 'node:assert/strict'
import test from 'node:test'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { isDefaultName } from '../src/identity.ts'
import { clearStorage, deleteOfflineFiles, LIST_VERSION, openStorage, readStorage, writeStorage } from '../src/storage.ts'

const shows = ['current', 'archived']
const order = {
  version: LIST_VERSION, catalogVersion: 1, includeMe: false,
  people: [
    { id: 'me', name: '我', quantities: { a: 2 } },
    { id: 'friend', name: '小海', quantities: { b: 1 } },
  ],
}

const empty = { includeMe: true, people: [{ id: 'me', name: '我', quantities: {} }] }
function edit(before, after, oldDrafts = [], drafts = []) {
  return { catalogVersion: 1, before, after, previousDrafts: JSON.stringify(oldDrafts), drafts: JSON.stringify(drafts) }
}

async function populated(t) {
  globalThis.indexedDB = new IDBFactory()
  const db = await openStorage(() => {})
  t.after(() => {
    db.close()
    delete globalThis.indexedDB
  })
  const { defaultName } = await readStorage(db, shows)
  for (const id of shows) await writeStorage(db, id, edit(empty, order), defaultName)
  await writeStorage(db, 'username', '小灯', defaultName)
  await writeStorage(db, 'exchange', '{"currency":"off"}', defaultName)
  await writeStorage(db, 'activeEvent', shows[0], defaultName)
  return db
}

test('clearing offline files only removes buppan static caches', async () => {
  const names = new Set(['buppan-static-v1', 'buppan-static-v20', 'buppan-static-v1-copy', 'other'])
  await deleteOfflineFiles({ keys: async () => [...names], delete: async name => names.delete(name) })
  assert.deepEqual([...names], ['buppan-static-v1-copy', 'other'])
})

test('a reset removes every show and setting and rejects stale writes from other tabs', async t => {
  const db = await populated(t)
  const { defaultName: old, lists } = await readStorage(db, shows)
  assert.deepEqual(lists, [order, order])
  const other = await openStorage(() => {})
  t.after(() => other.close())
  const alias = await clearStorage(db)
  assert.ok(isDefaultName(alias))
  assert.notEqual(alias, old)
  assert.equal(await writeStorage(other, 'username', '小灯', old), alias)
  assert.equal(await writeStorage(other, shows[0], edit(empty, order), old), alias)
  assert.deepEqual(await readStorage(db, shows), {
    defaultName: alias, username: undefined, activeEvent: undefined, exchange: undefined,
    lists: [undefined, undefined], drafts: [undefined, undefined],
  })
  await writeStorage(other, 'username', '新名字', alias)
  assert.equal((await readStorage(db, shows)).username, '新名字')
})

test('a failure clearing settings rolls back the list deletion', async t => {
  const db = await populated(t)
  const before = await readStorage(db, shows)
  const clear = IDBObjectStore.prototype.clear
  t.mock.method(IDBObjectStore.prototype, 'clear', function () {
    if (this.name === 'settings') throw new Error('settings unavailable')
    return clear.call(this)
  })
  await assert.rejects(clearStorage(db), /settings unavailable/)
  assert.deepEqual(await readStorage(db, shows), before)
})

test('unconfirmed drafts are scoped by event, independent of lists, and cleared with this profile', async t => {
  const db = await populated(t)
  const { defaultName } = await readStorage(db, shows)
  const drafts = JSON.stringify([{ id: 'friend', name: '小海', original: { b: 1 }, quantities: { b: 2 } }])
  await writeStorage(db, 'drafts:current', drafts, defaultName)
  const reopened = await readStorage(db, shows)
  assert.deepEqual(reopened.drafts, [drafts, undefined])
  assert.deepEqual(reopened.lists, [order, order])
  await clearStorage(db)
  await writeStorage(db, 'drafts:current', drafts, defaultName)
  assert.deepEqual((await readStorage(db, shows)).drafts, [undefined, undefined])
})

test('two tabs shopping for different friends preserve each other’s drafts and orders', async t => {
  const db = await populated(t)
  const { defaultName } = await readStorage(db, shows)
  const other = await openStorage(() => {})
  t.after(() => other.close())
  const first = { id: '', name: '小灯', original: {}, quantities: { a: 1 } }
  const second = { ...first, name: '小海', quantities: { b: 2 } }
  const id = 'new-event'
  const save = (tab, ...changes) => writeStorage(tab, id, edit(...changes), defaultName)
  await Promise.all([save(db, empty, empty, [], [first]), save(other, empty, empty, [], [second])])
  const pending = await readStorage(db, [id])
  assert.equal(pending.lists[0], undefined)
  assert.deepEqual(JSON.parse(pending.drafts[0]), [first, second])
  const a = { id: 'a', name: first.name, quantities: first.quantities }
  const b = { id: 'b', name: second.name, quantities: second.quantities }
  await save(db, empty, { ...empty, people: [...empty.people, a] }, [first], [])
  assert.deepEqual(JSON.parse((await readStorage(db, [id])).drafts[0]), [second])
  await save(other, empty, { ...empty, people: [...empty.people, b] }, [second], [])
  const confirmed = await readStorage(db, [id])
  assert.deepEqual(confirmed.lists[0].people, [...empty.people, a, b])
  assert.equal(confirmed.drafts[0], undefined)
})

test('a failed save leaves the original and the recoverable draft intact', async t => {
  const db = await populated(t)
  const { defaultName } = await readStorage(db, shows)
  const draft = { ...order.people[1], original: order.people[1].quantities, quantities: { b: 2 } }
  const updated = { ...order, people: [order.people[0], { ...order.people[1], quantities: draft.quantities }] }
  await writeStorage(db, shows[0], edit(order, order, [], [draft]), defaultName)
  const before = await readStorage(db, shows)
  const put = IDBObjectStore.prototype.put
  t.mock.method(IDBObjectStore.prototype, 'put', function (...args) {
    if (this.name !== 'lists') return put.apply(this, args)
    const request = put.apply(this, args)
    request.onsuccess = () => this.transaction.abort()
    return request
  })
  await assert.rejects(writeStorage(db, shows[0], edit(order, updated, [draft], []), defaultName))
  assert.deepEqual(await readStorage(db, shows), before)
})

test('a stale tab cannot silently replace another edit of the same order', async t => {
  const db = await populated(t)
  const { defaultName } = await readStorage(db, shows)
  const changed = n => ({ ...order, people: [order.people[0], { ...order.people[1], quantities: { b: n } }] })
  await writeStorage(db, shows[0], edit(order, changed(2)), defaultName)
  await assert.rejects(writeStorage(db, shows[0], edit(order, changed(3)), defaultName))
  assert.deepEqual((await readStorage(db, shows)).lists[0], changed(2))
})
