import { computed, ref, shallowRef } from 'vue'
import type { Product } from './catalog'
import { cleanName, randomName } from './identity.ts'
import { purchaseSummary } from './purchase.ts'
import { useSelection } from './useSelection.ts'

type Quantities = Record<string, number>
export interface Person {
  id: string
  name: string
  source?: string // Original sender or anonymous snapshot name, independent of a local nickname.
  selection: ReturnType<typeof useSelection>
}

export interface GroupSnapshot {
  includeMe: boolean
  people: { id: string; name: string; source?: string; quantities: Quantities }[]
}

function validateName(people: Person[], name: string, exceptId?: string) {
  if (!cleanName(name)) return '请输入用户名。'
  if (name.length > 24 || cleanName(name) !== name) return '请使用不超过 24 个字符的用户名。'
  if (people.some(p => p.id !== exceptId && p.name === name)) return '这个用户名已使用，请换一个。'
  return ''
}

export function useGroup(products: Product[]) {
  // The shop and every outgoing link belong to this person for the lifetime of the plan.
  const me: Person = { id: 'me', name: '我', selection: useSelection(products) }
  const friends = shallowRef<Person[]>([])
  const includeMe = ref(true)
  const people = computed(() => [me, ...friends.value])
  const snapshot = computed<GroupSnapshot>(() => ({
    includeMe: includeMe.value,
    people: people.value.map(({ selection, ...person }) => ({ ...person, quantities: selection.snapshot.value })),
  }))
  const orders = computed(() => snapshot.value.people.filter(p =>
    (p.id !== me.id || includeMe.value) && Object.keys(p.quantities).length))
  const summary = computed(() => purchaseSummary(products, orders.value))

  function nameError(name: string, exceptId?: string) {
    return validateName(people.value, name.trim(), exceptId)
  }

  function suggestName(hint = '') {
    const base = cleanName(hint) || randomName()
    const taken = new Set(people.value.map(p => p.name))
    let candidate = base
    for (let i = 2; taken.has(candidate); i++) {
      const suffix = '-' + i
      candidate = base.slice(0, 24 - suffix.length).replace(/[\uD800-\uDBFF]$/, '') + suffix
    }
    return candidate
  }

  function addPerson(name: string, quantities?: Quantities, source?: string) {
    if (nameError(name)) return
    const selection = useSelection(products)
    if (quantities && !selection.restore(quantities)) return
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const person = { id, name: name.trim(), selection, source }
    friends.value = [...friends.value, person]
    return person
  }

  function replacePerson(id: string, quantities: Quantities, source?: string) {
    const person = friends.value.find(p => p.id === id)
    if (!person) return false
    const selection = useSelection(products)
    if (!selection.restore(quantities)) return false
    friends.value = friends.value.map(p => p.id === id ? { ...p, selection, source: source ?? p.source } : p)
    return true
  }

  // Changes to a friend's order stay outside the persistent roster until explicitly accepted.
  function createDraft(name: string, friend?: Person): Person {
    const selection = useSelection(products)
    if (friend) selection.restore(friend.selection.snapshot.value)
    return { id: friend?.id ?? '', name, selection }
  }

  function saveDraft(draft: Person) {
    const quantities = draft.selection.snapshot.value
    if (draft.id) return replacePerson(draft.id, quantities) ? draft.id : undefined
    if (draft.selection.count.value) return addPerson(draft.name, quantities)?.id
  }

  function renamePerson(id: string, name: string) {
    if (nameError(name, id)) return
    friends.value = friends.value.map(p => p.id === id ? { ...p, name: name.trim() } : p)
  }

  function removePerson(id: string) {
    friends.value = friends.value.filter(p => p.id !== id)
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
      const source = typeof entry.source === 'string' ? cleanName(entry.source) : undefined
      restored.push({ id: entry.id, name: entry.name.trim(), source, selection })
    }
    friends.value = restored.slice(1)
    includeMe.value = saved.includeMe !== false
    return intact
  }

  return {
    me, friends, people, includeMe, orders, snapshot, summary, nameError, suggestName, addPerson,
    replacePerson, createDraft, saveDraft, renamePerson, removePerson, restoreGroup,
  }
}
