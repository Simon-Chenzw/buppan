import { computed, shallowRef } from 'vue'
import type { Product } from './catalog'
import { purchaseSummary } from './purchase.ts'
import { useSelection } from './useSelection.ts'

export interface Person {
  id: string
  name: string
  selection: ReturnType<typeof useSelection>
}

export interface GroupSnapshot {
  activeId: string
  people: { id: string; name: string; quantities: Record<string, number> }[]
}

function validateName(people: Person[], name: string, exceptId?: string) {
  if (!name || !name.replace(/[\s\p{Cf}]/gu, '')) return '请输入称呼。'
  if (name.length > 24 || /[\p{Cc}\u202a-\u202e]/u.test(name)) return '请使用不超过 24 个字符的称呼。'
  if (people.some(p => p.id !== exceptId && p.name === name)) return '这个称呼已使用，请换一个。'
  return ''
}

export function useGroup(products: Product[]) {
  const me: Person = { id: 'me', name: '我', selection: useSelection(products) }
  // Publish the roster and active ID together so a synchronous save always has a valid target.
  const group = shallowRef({ people: [me], activeId: me.id })
  const people = computed(() => group.value.people)
  const current = computed(() => people.value.find(p => p.id === group.value.activeId) ?? me)
  const selection = computed(() => current.value.selection)
  const multiple = computed(() => people.value.length > 1)
  const snapshots = computed(() => people.value.map(({ id, name, selection }) =>
    ({ id, name, quantities: selection.snapshot.value })))
  const snapshot = computed<GroupSnapshot>(() => ({ activeId: group.value.activeId, people: snapshots.value }))
  const summary = computed(() => purchaseSummary(products, snapshots.value))

  function nameError(name: string, exceptId?: string) {
    return validateName(people.value, name.trim(), exceptId)
  }

  function selectPerson(id: string) {
    if (id !== current.value.id && people.value.some(p => p.id === id)) {
      group.value = { people: people.value, activeId: id }
    }
  }

  function addPerson(name: string, quantities?: Record<string, number>) {
    if (nameError(name)) return
    const selection = useSelection(products)
    if (quantities && !selection.restore(quantities)) return
    // getRandomValues also works when a phone opens the dev server over HTTP.
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const person: Person = { id, name: name.trim(), selection }
    group.value = { people: [...people.value, person], activeId: id }
    return person
  }

  function renamePerson(id: string, name: string) {
    if (id === me.id || nameError(name, id)) return
    const updated = people.value.map(p => p.id === id ? { ...p, name: name.trim() } : p)
    group.value = { people: updated, activeId: current.value.id }
  }

  function removePerson(id: string) {
    if (id === me.id) return
    const activeId = current.value.id === id ? me.id : current.value.id
    group.value = { people: people.value.filter(p => p.id !== id), activeId }
  }

  function restoreGroup(saved: GroupSnapshot) {
    if (!Array.isArray(saved.people) || saved.people[0]?.id !== me.id) return false
    let intact = me.selection.restore(saved.people[0].quantities)
    const restored = [me]
    for (const entry of saved.people.slice(1)) {
      if (!entry || !entry.id || typeof entry.id !== 'string' || restored.some(p => p.id === entry.id)
        || typeof entry.name !== 'string' || validateName(restored, entry.name.trim())) {
        intact = false
        continue
      }
      const selection = useSelection(products)
      if (!selection.restore(entry.quantities)) intact = false
      restored.push({ id: entry.id, name: entry.name.trim(), selection })
    }
    const activeId = restored.find(p => p.id === saved.activeId)?.id ?? me.id
    group.value = { people: restored, activeId }
    return intact
  }

  return {
    me, people, current, selection, multiple, snapshot, summary,
    nameError, addPerson, selectPerson, renamePerson, removePerson, restoreGroup,
  }
}
