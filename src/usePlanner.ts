import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import { readExchange } from './checkout'
import type { Concert } from './events'
import { isDefaultName, profileName, randomName } from './identity'
import { LIST_VERSION, clearStorage, openStorage, openStorageChannel, readStorage, writeStorage, type EventEdit } from './storage'
import { useGroup } from './useGroup'

function createPlan(concert: Concert) {
  return {
    concert,
    ...useGroup(concert.products),
    newer: ref(false),
    adjusted: ref(false),
    draftError: ref(false),
    currency: new Intl.NumberFormat('zh-CN', {
      style: 'currency', currency: concert.currency, minimumFractionDigits: 0,
    }),
  }
}

export type Plan = ReturnType<typeof createPlan>
export type StorageStatus = 'saving' | 'saved' | 'unavailable' | 'newer'

export function usePlanner(concerts: Concert[]) {
  const plans = concerts.map(createPlan)
  const active = shallowRef(plans[0])
  const username = ref('')
  const defaultName = ref(randomName())
  const exchange = reactive(readExchange())
  const ready = ref(false)
  const unavailable = ref(false)
  const pending = ref(0)
  let db: IDBDatabase | undefined
  let disposed = false
  const resets = openStorageChannel('buppan-reset')

  function disconnect() {
    unavailable.value = true
    db?.close()
  }

  const status = computed<StorageStatus>(() => {
    if (unavailable.value) return 'unavailable'
    if (active.value.newer.value) return 'newer'
    return pending.value > 0 ? 'saving' : 'saved'
  })

  function resetProfile(alias: string) {
    if (disposed || !isDefaultName(alias) || defaultName.value === alias) return
    // Suspend synchronous persistence while discarding the previous profile.
    ready.value = false
    for (const plan of plans) {
      plan.me.selection.clear()
      plan.friends.value = []
      plan.includeMe.value = true
      plan.restoreDrafts(undefined)
      plan.draftError.value = false
      plan.adjusted.value = plan.newer.value = false
    }
    username.value = ''
    defaultName.value = alias
    Object.assign(exchange, readExchange())
    ready.value = true
  }

  if (resets) resets.onmessage = ({ data }) => {
    if (ready.value && data?.previous === defaultName.value) resetProfile(data.alias)
  }

  async function clearData() {
    if (!db || unavailable.value) throw new Error('本机存储不可用')
    const previous = defaultName.value
    const alias = await clearStorage(db)
    resetProfile(alias)
    if (!disposed) resets?.postMessage({ previous, alias })
  }

  async function save(key: string, value: string | EventEdit) {
    if (!ready.value || !db || unavailable.value) return
    pending.value++
    try {
      const previous = defaultName.value
      const current = await writeStorage(db, key, value, previous)
      if (previous === defaultName.value && current !== previous) resetProfile(current)
    } catch {
      disconnect()
    } finally {
      pending.value--
    }
  }

  // Bind each watcher to one concert so a rapid switch can never redirect a pending write.
  for (const plan of plans) {
    const { id, catalogVersion } = plan.concert
    // Vue batches synchronous changes to the roster and the draft into a
    // single write. Initialization and resets must never replay stale orders.
    watch([plan.snapshot, plan.draftData, defaultName, ready], ([after, drafts, profile], [before, previousDrafts, previousProfile, loaded]) => {
      if (!loaded || !ready.value || profile !== previousProfile || plan.newer.value) return
      if (before !== after) plan.adjusted.value = false
      void save(id, { catalogVersion, before, after, previousDrafts, drafts })
    })
  }
  watch(username, value => save('username', value), { flush: 'sync' })
  watch(exchange, value => save('exchange', JSON.stringify(value)), { flush: 'sync' })
  watch(active, plan => save('activeEvent', plan.concert.id), { flush: 'sync' })

  async function initialize() {
    try {
      db = await openStorage(disconnect)
      if (disposed || unavailable.value) return db.close()
      const saved = await readStorage(db, plans.map(p => p.concert.id))
      if (disposed || unavailable.value) return
      defaultName.value = saved.defaultName
      if (typeof saved.username === 'string') username.value = profileName(saved.username, saved.defaultName)
      Object.assign(exchange, readExchange(saved.exchange))
      active.value = plans.find(p => p.concert.id === saved.activeEvent) ?? plans[0]
      plans.forEach((plan, i) => {
        const list = saved.lists[i]
        if (!list || list.version < LIST_VERSION) {
          plan.draftError.value = !plan.restoreDrafts(saved.drafts[i])
          return
        }
        if (list.version !== LIST_VERSION || !Number.isSafeInteger(list.catalogVersion)
          || list.catalogVersion > plan.concert.catalogVersion) {
          plan.newer.value = true
          return
        }
        plan.adjusted.value = !plan.restoreGroup(list)
        plan.draftError.value = !plan.restoreDrafts(saved.drafts[i])
      })
    } catch {
      disconnect()
    } finally {
      ready.value = true
    }
  }

  // A stalled private-browsing storage request must not leave the shop inaccessible.
  const timeout = setTimeout(() => {
    disconnect()
    ready.value = true
  }, 4000)
  void initialize().finally(() => clearTimeout(timeout))
  onScopeDispose(() => {
    disposed = true
    resets?.close()
    clearTimeout(timeout)
    db?.close()
  })

  return { plans, active, username, defaultName, exchange, status, ready, clearData }
}
