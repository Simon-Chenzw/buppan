import type { Product } from './catalog'
import { sameList } from './share.ts'
import type { Person } from './useGroup'

type Quantities = Record<string, number>

// Legacy anonymous links have no sender. Give the same snapshot a repeatable name.
export function anonymousName(concertId: string, quantities: Quantities) {
  const key = JSON.stringify([concertId, Object.keys(quantities).sort().map(id => [id, quantities[id]])])
  let hash = 2166136261
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  }
  return '朋友 ' + (hash >>> 0).toString(36).toUpperCase().padStart(5, '0').slice(-5)
}

// '' creates a friend. null asks the recipient to resolve multiple possible matches.
export function friendTarget(friends: Person[], source: string, quantities: Quantities): string | null {
  const matching = friends.filter(person => person.source === source || person.name === source)
  const same = matching.find(person => sameList(person.selection.snapshot.value, quantities))
  if (same) return same.id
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
