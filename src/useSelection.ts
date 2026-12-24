import { computed, ref } from 'vue'
import type { Product, Variant } from './catalog'

export function useSelection(products: Product[]) {
  const quantities = ref(new Map<string, number>())

  function quantity(variant: Variant) {
    return quantities.value.get(variant.id) ?? 0
  }

  function productCount(product: Product) {
    return product.variants.reduce((sum, variant) => sum + quantity(variant), 0)
  }

  // One box can consume several units of a shared pack limit.
  function remaining(product: Product, variant: Variant, selected = quantities.value) {
    if (product.exclusive && product.variants.some(v => v.id !== variant.id && selected.has(v.id))) return 0
    // Even when the venue publishes no limit, a shared quantity must fit in one byte.
    const available = (variant.limit ?? 255) - (selected.get(variant.id) ?? 0)
    if (product.limit === undefined) return available
    const used = product.variants.reduce((sum, v) => sum + (selected.get(v.id) ?? 0) * (v.units ?? 1), 0)
    return Math.min(available, Math.floor((product.limit - used) / (variant.units ?? 1)))
  }

  function canAdd(product: Product, variant: Variant) {
    return remaining(product, variant) > 0
  }

  function change(product: Product, variant: Variant, step: 1 | -1) {
    if (step === 1 && !canAdd(product, variant)) return
    const next = quantity(variant) + step
    if (next > 0) quantities.value.set(variant.id, next)
    else quantities.value.delete(variant.id)
  }

  // Use the current catalog's IDs, prices and limits when rehydrating an older list.
  function restore(saved: unknown) {
    const restored = new Map<string, number>()
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
      quantities.value = restored
      return false
    }
    const values = saved as Record<string, unknown>
    for (const product of products) {
      for (const variant of product.variants) {
        const value = values[variant.id]
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) continue
        const accepted = Math.min(value, remaining(product, variant, restored))
        if (accepted > 0) restored.set(variant.id, accepted)
      }
    }
    // Publish one snapshot so persistence never sees a partially imported list.
    quantities.value = restored
    return restored.size === Object.keys(values).length
      && Object.entries(values).every(([id, value]) => restored.get(id) === value)
  }

  const snapshot = computed(() => Object.fromEntries(quantities.value))
  const lines = computed(() => products.flatMap(product =>
    product.variants.filter(quantity).map(variant => ({
      product, variant, count: quantity(variant), subtotal: quantity(variant) * variant.price,
    })),
  ))
  const count = computed(() => lines.value.reduce((sum, line) => sum + line.count, 0))
  const total = computed(() => lines.value.reduce((sum, line) => sum + line.subtotal, 0))

  return { quantity, productCount, canAdd, change, lines, count, total, snapshot, restore, clear: () => quantities.value.clear() }
}
