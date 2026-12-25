import type { Product } from './catalog'
import type { Concert } from './events'
import { cleanName } from './identity.ts'
import { decodeList } from './share.ts'
import type { Person } from './useGroup'
import { useSelection } from './useSelection.ts'

type Quantities = Record<string, number>

// A preview is detached from the saved lists until the recipient confirms.
export function previewList(input: string, concerts: readonly Concert[], current?: Concert) {
  const decoded = decodeList(input, concerts, current)
  const { concert, quantities } = decoded
  const selection = useSelection(concert.products)
  if (!selection.restore(quantities)) throw new Error('清单中的数量或规格不符合本场限购规则，无法导入。')
  const name = cleanName(decoded.name)
  return { concert, selection, name, source: name || anonymousName(concert.id, quantities) }
}

export type ImportAction = 'added' | 'updated' | 'view'
export type OrderFeedback = { id: string; action: Exclude<ImportAction, 'view'> }
export type ImportPreview = ReturnType<typeof previewList>

// Legacy anonymous links have no sender. Give the same snapshot a repeatable name.
export function anonymousName(concertId: string, quantities: Quantities) {
  const key = JSON.stringify([concertId, Object.keys(quantities).sort().map(id => [id, quantities[id]])])
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  }
  return '朋友 ' + (hash >>> 0).toString(36).toUpperCase().padStart(5, '0').slice(-5)
}

export function friendCandidates(friends: Person[], name: string) {
  return friends.filter(person => person.source === name || person.name === name)
}

// Equal quantities do not identify the sender. Ask when several friends match.
export function friendTarget(friends: Person[], source: string): string | null {
  const matching = friendCandidates(friends, source)
  if (!matching.length) return ''
  return matching.length === 1 ? matching[0].id : null
}

// Walk the full catalog so removals and switches between sizes or packaging are visible.
export function importChanges(products: Product[], before: Quantities, after: Quantities) {
  return products.flatMap(product => product.variants.flatMap(variant => {
    const previous = before[variant.id] ?? 0
    const count = after[variant.id] ?? 0
    return previous === count ? [] : [{ product, variant, previous, count, delta: count - previous }]
  }))
}
