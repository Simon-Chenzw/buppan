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

async function populated(t) {
  globalThis.indexedDB = new IDBFactory()
  const db = await openStorage(() => {})
  t.after(() => {
    db.close()
    delete globalThis.indexedDB
  })
  const { defaultName } = await readStorage(db, shows)
  for (const id of shows) await writeStorage(db, id, order, defaultName)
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
  assert.equal(await writeStorage(other, shows[0], order, old), alias)
  assert.deepEqual(await readStorage(db, shows), {
    defaultName: alias, username: undefined, activeEvent: undefined, exchange: undefined,
    lists: [undefined, undefined],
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
