import { computed, reactive } from 'vue'
import type { Product, Variant } from './catalog'

export function useSelection(products: Product[]) {
  const quantities = reactive(new Map<string, number>())

  function quantity(variant: Variant) {
    return quantities.get(variant.id) ?? 0
  }

  function productCount(product: Product) {
    return product.variants.reduce((sum, variant) => sum + quantity(variant), 0)
  }

  // One box can consume several units of a shared pack limit.
  function remaining(product: Product, variant: Variant) {
    if (product.exclusive && productCount(product) > quantity(variant)) return 0
    const available = (variant.limit ?? Number.MAX_SAFE_INTEGER) - quantity(variant)
    if (product.limit === undefined) return available
    const used = product.variants.reduce((sum, v) => sum + quantity(v) * (v.units ?? 1), 0)
    return Math.min(available, Math.floor((product.limit - used) / (variant.units ?? 1)))
  }

  function canAdd(product: Product, variant: Variant) {
    return remaining(product, variant) > 0
  }

  function change(product: Product, variant: Variant, step: 1 | -1) {
    if (step === 1 && !canAdd(product, variant)) return
    const next = quantity(variant) + step
    if (next > 0) quantities.set(variant.id, next)
    else quantities.delete(variant.id)
  }

  // Use the current catalog's IDs, prices and limits when rehydrating an older list.
  function restore(saved: unknown) {
    quantities.clear()
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false
    const values = saved as Record<string, unknown>
    for (const product of products) {
      for (const variant of product.variants) {
        const value = values[variant.id]
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) continue
        const accepted = Math.min(value, remaining(product, variant))
        if (accepted > 0) quantities.set(variant.id, accepted)
      }
    }
    return quantities.size === Object.keys(values).length
      && Object.entries(values).every(([id, value]) => quantities.get(id) === value)
  }

  const snapshot = computed(() => Object.fromEntries(quantities))
  const lines = computed(() => products.flatMap(product =>
    product.variants.filter(quantity).map(variant => ({
      product, variant, count: quantity(variant), subtotal: quantity(variant) * variant.price,
    })),
  ))
  const count = computed(() => lines.value.reduce((sum, line) => sum + line.count, 0))
  const total = computed(() => lines.value.reduce((sum, line) => sum + line.subtotal, 0))

  return { quantity, productCount, canAdd, change, lines, count, total, snapshot, restore, clear: () => quantities.clear() }
}
