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

  function canAdd(product: Product, variant: Variant) {
    const count = productCount(product)
    if (product.exclusive && count > quantity(variant)) return false
    if (product.limit !== undefined && count >= product.limit) return false
    return variant.limit === undefined || quantity(variant) < variant.limit
  }

  function change(product: Product, variant: Variant, step: 1 | -1) {
    if (step === 1 && !canAdd(product, variant)) return
    const next = quantity(variant) + step
    if (next > 0) quantities.set(variant.id, next)
    else quantities.delete(variant.id)
  }

  const lines = computed(() => products.flatMap(product =>
    product.variants.filter(quantity).map(variant => ({
      product, variant, count: quantity(variant), subtotal: quantity(variant) * variant.price,
    })),
  ))
  const count = computed(() => lines.value.reduce((sum, line) => sum + line.count, 0))
  const total = computed(() => lines.value.reduce((sum, line) => sum + line.subtotal, 0))

  return { quantity, productCount, canAdd, change, lines, count, total }
}
