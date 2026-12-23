import { printedNumber, variantName } from './catalog.ts'
import { drawPhoto, loadPhoto, painter, png } from './imageCanvas.ts'
import type { Plan } from './usePlanner'

export type PurchaseScope = 'mine' | 'group'
const width = 1080
const footer = 144
const maxItems = 8
const ink = '#10264a'

// Only pass the details needed at the counter to the renderer. Prices, names
// of buyers, allocations and warnings stay in the planner.
export function purchaseImagePages(plan: Plan, scope: PurchaseScope) {
  const { concert, currency } = plan
  const combined = scope === 'group' ? plan.summary.value : undefined
  const selection = plan.me.selection
  const lines = combined?.lines ?? selection.lines.value
  const orderCount = combined?.count ?? selection.count.value
  const orderTotal = combined?.total ?? selection.total.value
  const items = lines.map(({ product, variant, count }) => {
    const style = concert.members[variant.style ?? '']?.name ?? variant.style
    return {
      id: variant.id, count,
      code: printedNumber(variant) ?? product.id.padStart(2, '0'),
      title: product.shortName ?? product.name,
      detail: variantName({ ...variant, style }),
      image: variant.image ?? product.image,
      thumbnail: product.thumbnail.src,
    }
  })
  const pages = Math.ceil(items.length / maxItems)
  const offset = (i: number) => Math.ceil(i * items.length / pages)
  const rowHeight = items.length <= 2 ? 264 : 202
  return Array.from({ length: pages }, (_, index) => {
    const batch = items.slice(offset(index), offset(index + 1))
    return {
      scope, index, pages, items: batch, width, rowHeight,
      height: batch.length * rowHeight + footer,
      orderCount, orderTotal, currency,
      id: concert.id, accent: concert.themeColor,
      show: [concert.location + '站', concert.day].filter(Boolean).join(' '),
    }
  })
}

export type PurchasePage = ReturnType<typeof purchaseImagePages>[number]

export async function renderPurchaseImage(page: PurchasePage, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const { items, accent, currency, height, index, pages, rowHeight } = page
  const photos = await Promise.all(items.map(item => loadPhoto(item.image, item.thumbnail, signal)))
  signal?.throwIfAborted()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  try {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('当前浏览器无法生成图片。')
    ctx.imageSmoothingQuality = 'high'
    ctx.textBaseline = 'middle'
    const { label, box } = painter(ctx)
    box(0, 0, width, height, 0, 'white')
    // Align all item numbers and quantities so the seller can scan down either edge.
    items.forEach((item, i) => {
      const top = i * rowHeight
      const y = top + rowHeight / 2
      if (i) box(30, top - 2, width - 60, 4, 0, '#e1e9f4')
      label(item.code, 110, y, 68, ink, 174, 800, 'center')
      drawPhoto(ctx, photos[i], 210, top + 16, 190, rowHeight - 32)
      if (item.detail) {
        label(item.detail, 426, y - 30, 55, ink, 420, 750)
        label(item.title, 426, y + 37, 40, '#425a7d', 420, 550)
      } else {
        label(item.title, 426, y, 48, ink, 420)
      }
      box(870, y - 56, 180, 112, 22, accent)
      label('×' + item.count, 960, y, 76, 'white', 158, 800, 'center')
    })

    const y = height - footer / 2
    box(0, height - footer, width, footer, 0, ink)
    if (pages > 1) label(`${index + 1} / ${pages}`, 36, y, 46, '#cfdef7', 166)
    label((pages > 1 ? '全单 ' : '合计 ') + page.orderCount + ' 件', pages > 1 ? 236 : 36, y, 48, 'white', 330)
    label(currency.format(page.orderTotal), 1044, y, 66, 'white', 460, 800, 'right')
    const blob = await png(canvas)
    signal?.throwIfAborted()
    return new File([blob], `${page.id}-purchase-${page.scope}-${index + 1}.png`, { type: 'image/png' })
  } finally {
    canvas.width = canvas.height = 0
  }
}
