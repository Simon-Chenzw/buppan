import { computed, ref, shallowRef } from 'vue'
import type { Product } from './catalog'
import { cleanName, randomName } from './identity.ts'
import { sameList } from './share.ts'
import { purchaseSummary } from './purchase.ts'
import { useSelection } from './useSelection.ts'

type Quantities = Record<string, number>
export interface Person {
  id: string
  name: string
  source?: string // Original sender or anonymous snapshot name, independent of a local nickname.
  selection: ReturnType<typeof useSelection>
}

export interface Draft extends Person {
  original: Quantities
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
  const drafts = shallowRef<Draft[]>([])
  const pendingDrafts = computed(() => drafts.value.filter(draftChanged))
  const draftData = computed(() => JSON.stringify(pendingDrafts.value.map(({ id, name, original, selection }) => ({
    id, name, original, quantities: selection.snapshot.value,
  }))))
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
    for (const draft of pendingDrafts.value) if (!draft.id) taken.add(draft.name)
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

  function draftChanged(draft: Draft) {
    return !sameList(draft.original, draft.selection.snapshot.value)
  }

  function hasDraft(id: string) {
    return pendingDrafts.value.some(d => d.id === id)
  }

  function hasNewDraft(name: string) {
    return pendingDrafts.value.some(d => !d.id && d.name === name)
  }

  // Identify existing friends by id, new orders by their reserved local name.
  function createDraft(name: string, friend?: Person): Draft {
    const existing = drafts.value.find(d => friend ? d.id === friend.id : !d.id && d.name === name)
    if (existing) return existing
    const selection = useSelection(products)
    const original = friend?.selection.snapshot.value ?? {}
    selection.restore(original)
    const draft = { id: friend?.id ?? '', name, original, selection }
    drafts.value = [...drafts.value, draft]
    return draft
  }

  function discardDraft(draft: Draft) {
    drafts.value = drafts.value.filter(d => d !== draft)
  }

  function draftConflict(draft: Draft) {
    if (!draft.id) return !!nameError(draft.name)
    const friend = friends.value.find(p => p.id === draft.id)
    return !friend || !sameList(friend.selection.snapshot.value, draft.original)
  }

  function saveDraft(draft: Draft) {
    if (!drafts.value.includes(draft) || !draft.selection.count.value || !draftChanged(draft) || draftConflict(draft)) return
    const quantities = draft.selection.snapshot.value
    const id = draft.id
      ? (replacePerson(draft.id, quantities) ? draft.id : undefined)
      : addPerson(draft.name, quantities)?.id
    if (id) discardDraft(draft)
    return id
  }

  function restoreDrafts(raw: unknown) {
    drafts.value = []
    if (!raw) return true
    if (typeof raw !== 'string') return false
    let entries: unknown
    try { entries = JSON.parse(raw) } catch { return false }
    if (!Array.isArray(entries)) return false
    const restored: Draft[] = []
    for (const item of entries) {
      if (typeof item?.id !== 'string' || item.id === me.id || typeof item.name !== 'string'
        || !item.name || cleanName(item.name) !== item.name
        || restored.some(d => item.id ? d.id === item.id : !d.id && d.name === item.name)) continue
      const selection = useSelection(products)
      // Validate both snapshots against today's catalog. Never rebase silently.
      if (!selection.restore(item.original) || (!item.id && selection.count.value)) continue
      const original = selection.snapshot.value
      if (!selection.restore(item.quantities) || sameList(original, selection.snapshot.value)) continue
      const name = friends.value.find(p => p.id === item.id)?.name ?? item.name
      restored.push({ id: item.id, name, original, selection })
    }
    drafts.value = restored
    return restored.length === entries.length
  }

  function renamePerson(id: string, name: string) {
    if (nameError(name, id) || hasNewDraft(name.trim())) return
    friends.value = friends.value.map(p => p.id === id ? { ...p, name: name.trim() } : p)
    drafts.value = drafts.value.map(d => d.id === id ? { ...d, name: name.trim() } : d)
  }

  function removePerson(id: string) {
    friends.value = friends.value.filter(p => p.id !== id)
    drafts.value = drafts.value.filter(d => d.id !== id)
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
    replacePerson, renamePerson, removePerson, restoreGroup,
    pendingDrafts, draftData, hasDraft, hasNewDraft, createDraft, saveDraft, discardDraft, draftConflict, draftChanged, restoreDrafts,
  }
}
