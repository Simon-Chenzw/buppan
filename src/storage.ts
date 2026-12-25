import { isDefaultName, randomName } from './identity.ts'
import { sameList } from './share.ts'
import type { GroupSnapshot } from './useGroup'

// DB version tracks object stores. List format and concert revisions evolve independently.
const DB_VERSION = 1
export const LIST_VERSION = 3

export interface SavedList extends GroupSnapshot {
  version: number
  catalogVersion: number
}

export function openStorageChannel(name: string) {
  try {
    return new BroadcastChannel(name)
  } catch {
    // Some private browsing contexts block cross-tab communication.
    return undefined
  }
}

export async function deleteOfflineFiles(storage: CacheStorage) {
  const names = (await storage.keys()).filter(name => /^buppan-static-v\d+$/.test(name))
  await Promise.all(names.map(name => storage.delete(name)))
}

export function openStorage(onDisconnect: () => void) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('buppan', DB_VERSION)
    let blocked = false
    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) {
        request.result.createObjectStore('settings')
        request.result.createObjectStore('lists')
      }
    }
    request.onblocked = () => {
      blocked = true
      reject(new Error('IndexedDB upgrade blocked'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      if (blocked) return db.close()
      db.onversionchange = () => {
        db.close()
        onDisconnect()
      }
      db.onclose = onDisconnect
      resolve(db)
    }
  })
}

export function readStorage(db: IDBDatabase, eventIds: string[]) {
  return new Promise<{
    username: unknown
    defaultName: string
    activeEvent: unknown
    exchange: unknown
    lists: (SavedList | undefined)[]
    drafts: unknown[]
  }>((resolve, reject) => {
    // Serialize first launches in different tabs so they agree on a single alias.
    const tx = db.transaction(['settings', 'lists'], 'readwrite')
    const settings = tx.objectStore('settings')
    const username = settings.get('username')
    const alias = settings.get('defaultName')
    let defaultName: string
    alias.onsuccess = () => {
      if (isDefaultName(alias.result)) {
        defaultName = alias.result
      } else {
        defaultName = randomName()
        settings.put(defaultName, 'defaultName')
      }
    }
    const activeEvent = settings.get('activeEvent')
    const exchange = settings.get('exchange')
    const drafts = eventIds.map(id => settings.get('drafts:' + id))
    const lists = eventIds.map(id => tx.objectStore('lists').get(id))
    tx.oncomplete = () => resolve({
      username: username.result, defaultName, activeEvent: activeEvent.result, exchange: exchange.result,
      lists: lists.map(r => r.result), drafts: drafts.map(r => r.result),
    })
    tx.onabort = () => reject(tx.error)
  })
}

export function clearStorage(db: IDBDatabase) {
  const alias = randomName()
  return new Promise<string>((resolve, reject) => {
    const tx = db.transaction(['settings', 'lists'], 'readwrite')
    tx.oncomplete = () => resolve(alias)
    tx.onabort = () => reject(tx.error)
    try {
      tx.objectStore('lists').clear()
      const settings = tx.objectStore('settings')
      settings.clear()
      settings.put(alias, 'defaultName')
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}

export interface EventEdit {
  catalogVersion: number
  before: GroupSnapshot
  after: GroupSnapshot
  previousDrafts: string
  drafts: string
}

type Row = GroupSnapshot['people'][number] & { original?: Record<string, number> }

function sameRow(a?: Row, b?: Row) {
  if (!a || !b) return a === b
  return (a.id === 'me' || a.name === b.name) && a.source === b.source
    && sameList(a.quantities, b.quantities) && sameList(a.original ?? {}, b.original ?? {})
}

// Apply only this tab's edits. Two tabs can be shopping for different friends
// at once. If both edited the same order, protect the first committed copy.
function mergeRows(stored: Row[], before: Row[], after: Row[]) {
  const index = (rows: Row[]) => new Map(rows.map(row => [row.id ? 'id:' + row.id : 'name:' + row.name, row]))
  const result = index(stored)
  const previous = index(before)
  const next = index(after)
  for (const key of new Set([...previous.keys(), ...next.keys()])) {
    const old = previous.get(key)
    const value = next.get(key)
    if (sameRow(old, value)) continue
    if (!sameRow(old, result.get(key)) && !sameRow(value, result.get(key))) return
    if (value) result.set(key, value)
    else result.delete(key)
  }
  return [...result.values()]
}

function writeEvent(tx: IDBTransaction, id: string, edit: EventEdit) {
  const { before, after, previousDrafts, drafts, catalogVersion } = edit
  const lists = tx.objectStore('lists')
  const settings = tx.objectStore('settings')
  const draftKey = 'drafts:' + id
  // Read the latest rows under the same transaction that saves the order
  // and retires its draft. An abort leaves the recoverable draft intact.
  const stored = lists.get(id)
  const pending = settings.get(draftKey)
  pending.onsuccess = () => {
    const list = stored.result as SavedList | undefined
    if (list && (list.version > LIST_VERSION || list.catalogVersion > catalogVersion)) return tx.abort()
    if (before !== after) {
      const current = list?.version === LIST_VERSION ? list : undefined
      const people = mergeRows(current?.people ?? [{ id: 'me', name: '我', quantities: {} }], before.people, after.people)
      if (!people || new Set(people.map(p => p.name)).size !== people.length) return tx.abort()
      const includeMe = before.includeMe === after.includeMe ? current?.includeMe ?? true : after.includeMe
      if (includeMe && people.length === 1 && !Object.keys(people[0].quantities).length) lists.delete(id)
      else lists.put({ version: LIST_VERSION, catalogVersion, people, includeMe }, id)
    }
    if (previousDrafts !== drafts) {
      const rows = mergeRows(JSON.parse(pending.result ?? '[]'), JSON.parse(previousDrafts), JSON.parse(drafts))
      if (!rows) return tx.abort()
      if (rows.length) settings.put(JSON.stringify(rows), draftKey)
      else settings.delete(draftKey)
    }
  }
}

export function writeStorage(db: IDBDatabase, key: string, value: string | EventEdit, alias: string) {
  return new Promise<string>((resolve, reject) => {
    const tx = db.transaction(typeof value === 'string' ? 'settings' : ['settings', 'lists'], 'readwrite')
    const settings = tx.objectStore('settings')
    const current = settings.get('defaultName')
    tx.oncomplete = () => resolve(current.result)
    tx.onabort = () => reject(tx.error)
    current.onsuccess = () => {
      // A sleeping tab must not restore old orders after another tab resets this profile.
      if (current.result !== alias) return
      if (typeof value === 'string') settings.put(value, key)
      else writeEvent(tx, key, value)
    }
  })
}
