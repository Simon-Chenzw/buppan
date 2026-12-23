import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import { readExchange } from './checkout'
import type { Concert } from './events'
import { profileName, randomName } from './identity'
import { LIST_VERSION, openStorage, readStorage, writeStorage, type SavedList } from './storage'
import { useGroup } from './useGroup'

function createPlan(concert: Concert) {
  return {
    concert,
    ...useGroup(concert.products),
    newer: ref(false),
    adjusted: ref(false),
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

  function disconnect() {
    unavailable.value = true
    db?.close()
  }

  const status = computed<StorageStatus>(() => {
    if (unavailable.value) return 'unavailable'
    if (active.value.newer.value) return 'newer'
    return pending.value > 0 ? 'saving' : 'saved'
  })

  async function save(key: string, value: string | SavedList) {
    if (!ready.value || !db || unavailable.value) return
    pending.value++
    try {
      await writeStorage(db, key, value)
    } catch {
      disconnect()
    } finally {
      pending.value--
    }
  }

  // Bind each watcher to one concert so a rapid switch can never redirect a pending write.
  for (const plan of plans) {
    const { id, catalogVersion } = plan.concert
    watch(plan.snapshot, snapshot => {
      if (!ready.value || plan.newer.value) return
      plan.adjusted.value = false
      void save(id, { version: LIST_VERSION, catalogVersion, ...snapshot })
    }, { flush: 'sync' })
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
        if (!list || list.version < LIST_VERSION) return
        if (list.version !== LIST_VERSION || !Number.isSafeInteger(list.catalogVersion)
          || list.catalogVersion > plan.concert.catalogVersion) {
          plan.newer.value = true
          return
        }
        plan.adjusted.value = !plan.restoreGroup(list)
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
    clearTimeout(timeout)
    db?.close()
  })

  return { plans, active, username, defaultName, exchange, status, ready }
}
