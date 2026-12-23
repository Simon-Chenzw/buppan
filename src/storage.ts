import { isDefaultName, randomName } from './identity.ts'
import type { GroupSnapshot } from './useGroup'

// DB version tracks object stores. List format and concert revisions evolve independently.
const DB_VERSION = 1
export const LIST_VERSION = 3

export interface SavedList extends GroupSnapshot {
  version: number
  catalogVersion: number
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
    const lists = eventIds.map(id => tx.objectStore('lists').get(id))
    tx.oncomplete = () => resolve({
      username: username.result, defaultName, activeEvent: activeEvent.result, exchange: exchange.result,
      lists: lists.map(r => r.result),
    })
    tx.onabort = () => reject(tx.error)
  })
}

export function writeStorage(db: IDBDatabase, key: string, value: string | SavedList) {
  // Start the transaction immediately, including when the user reloads after tapping +.
  return new Promise<void>((resolve, reject) => {
    const store = typeof value === 'string' ? 'settings' : 'lists'
    const tx = db.transaction(store, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    const records = tx.objectStore(store)
    if (typeof value !== 'string' && value.includeMe && value.people.length === 1
      && !Object.keys(value.people[0].quantities).length) {
      records.delete(key)
    } else {
      records.put(value, key)
    }
  })
}
