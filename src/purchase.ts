import type { Product, Variant } from './catalog'

interface PurchaseLine {
  product: Product
  variant: Variant
  count: number
  subtotal: number
  allocations: { id: string; count: number }[]
  warning: string
}

// Keep the full demand even when a single checkout would exceed the posted limits.
export function purchaseSummary(products: Product[], people: { id: string; quantities: Record<string, number> }[]) {
  const lines: PurchaseLine[] = []
  let count = 0
  let total = 0
  let warnings = 0
  for (const product of products) {
    const group: PurchaseLine[] = []
    let units = 0
    for (const variant of product.variants) {
      const allocations = people.flatMap(({ id, quantities }) => {
        const n = quantities[variant.id]
        return Number.isSafeInteger(n) && n > 0 ? [{ id, count: n }] : []
      })
      if (!allocations.length) continue
      const quantity = allocations.reduce((sum, part) => sum + part.count, 0)
      const subtotal = quantity * variant.price
      const warning = variant.limit !== undefined && quantity > variant.limit
        ? `单笔限购 ${variant.limit} ${variant.unit ?? '件'}` : ''
      group.push({ product, variant, count: quantity, subtotal, allocations, warning })
      // A box counts as one item in the cart but uses several packs of the shared quota.
      units += quantity * (variant.units ?? 1)
      count += quantity
      total += subtotal
    }

    let shared = ''
    if (product.exclusive && group.length > 1) {
      shared = '单笔只能选一种包装'
    } else if (product.limit !== undefined && units > product.limit) {
      const unit = product.variants.find(v => !v.units)?.unit ?? '件'
      shared = `合计 ${units} ${unit}，单笔限购 ${product.limit} ${unit}`
    }
    if (shared) {
      for (const line of group) line.warning = [shared, line.warning].filter(Boolean).join('，')
    }
    if (group.some(line => line.warning)) warnings++
    lines.push(...group)
  }
  return { count, total, lines, warnings }
}
