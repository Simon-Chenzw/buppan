import { limitText, printedNumber, variantName, type Product, type Variant } from './catalog.ts'
import type { Plan } from './usePlanner'

export type PurchaseScope = 'mine' | 'group'
type Line = { product: Product; variant: Variant; count: number; warning?: string }

// Only collapse a complete run of styles or sizes. Packs, boxes and different
// colours with their own size runs still need separate instructions at the counter.
function fullRun(lines: Line[]) {
  const { product, variant, count } = lines[0]
  if (lines.length < 2 || lines.length !== product.variants.length || product.exclusive) return
  if (lines.some(({ variant: v, count: n }) => n !== count || v.price !== variant.price || v.unit || v.units)) return
  const sizes = lines.every(({ variant: v }) => v.size && v.style === variant.style)
  const styles = lines.every(({ variant: v }) => v.style && !v.size)
  if (!sizes && !styles) return
  const range = sizes
    ? [variant.style, lines.map(line => line.variant.size).join('/')].filter(Boolean).join(' ')
    : `全${lines.length}款`
  return { detail: `${range} · 各${count}件`, shareDetail: sizes ? range : '全套' }
}

// Build export rows after applying the group inclusion switch and combining
// identical variants. Cart lines, allocations and per-item prices stay intact.
export function imageOrder(plan: Plan, scope: PurchaseScope) {
  const { concert, me } = plan
  const combined = scope === 'group' ? plan.summary.value : undefined
  const lines = combined?.lines ?? me.selection.lines.value
  function swatches(variants: Variant[]) {
    return variants.flatMap(v => {
      const member = v.style && concert.members[v.style]
      return member ? [member.color] : []
    })
  }
  const groups = new Map<Product, Line[]>()
  for (const line of lines) {
    const group = groups.get(line.product)
    if (group) group.push(line)
    else groups.set(line.product, [line])
  }
  const rows = []
  for (const [product, group] of groups) {
    const code = product.id.padStart(2, '0')
    const base = { title: product.shortName ?? product.name, thumbnail: product.thumbnail.src }
    // A complete set may span many per-style limits. Use the original lines'
    // warnings, never the displayed total number of pieces in the set.
    const limit = group.some(line => line.warning) ? limitText(product) : ''
    const run = fullRun(group)
    if (run) {
      rows.push({
        ...base, id: product.id, code, image: product.image, detail: run.detail, full: true, limit,
        count: group.reduce((sum, line) => sum + line.count, 0),
        share: { detail: run.shareDetail, count: group[0].count, colors: swatches(product.variants) },
      })
    } else {
      for (const { variant, count, warning } of group) {
        const style = concert.members[variant.style ?? '']?.name ?? variant.style
        const detail = variantName({ ...variant, style })
        rows.push({
          ...base, id: variant.id, code: printedNumber(variant) ?? code,
          image: variant.image ?? product.image, detail, full: false, count, limit: warning ? limit : '',
          share: { detail, count, colors: swatches([variant]) },
        })
      }
    }
  }
  return {
    rows,
    count: combined?.count ?? me.selection.count.value,
    total: combined?.total ?? me.selection.total.value,
  }
}
