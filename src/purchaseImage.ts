import { drawPhoto, drawRows, imageSize, imageWidth as width, painter, renderPng } from './imageCanvas.ts'
import { imageOrder, type PurchaseScope } from './imageOrder.ts'
import type { Plan } from './usePlanner'

const footer = 114
const ink = '#10264a'

export function purchaseImageLayout(plan: Plan, scope: PurchaseScope) {
  const { concert, currency } = plan
  const { rows, count, total } = imageOrder(plan, scope)
  // No unit prices, subtotals or buyer information on the seller's copy.
  const items = rows.map(({ price, subtotal, series, ...item }) => item)
  const rowHeight = items.length <= 2 ? 180 : 136
  return {
    ...imageSize(items.length * rowHeight + footer),
    scope, items, rowHeight, orderCount: count, orderTotal: total, currency,
    id: concert.id, accent: concert.themeColor, show: concert.fullName,
  }
}

export async function renderPurchaseImage(order: ReturnType<typeof purchaseImageLayout>, signal?: AbortSignal) {
  const { items, accent, currency, layoutHeight: height, rowHeight } = order
  if (!items.length) throw new Error('请先选择商品。')
  return renderPng(`${order.id}-purchase-${order.scope}.png`, order, async ctx => {
    const { label, box } = painter(ctx)
    box(0, 0, width, height, 0, 'white')
    // Keep the item codes and quantities aligned down either edge.
    await drawRows(items, (item, i, photo) => {
      const top = i * rowHeight
      const y = top + rowHeight / 2
      if (i) box(24, top - 1, width - 48, 2, 0, '#dce5f0')
      label(item.code, 93, y, 61, ink, 158, 800, 'center')
      drawPhoto(ctx, photo, 180, top + 8, 138, rowHeight - 16)
      if (item.detail) {
        label(item.detail, 342, y - 24, 50, ink, 510, 750)
        label(item.title, 342, y + 31, 39, '#425a7d', 510, 550)
      } else {
        label(item.title, 342, y, 48, ink, 510)
      }
      box(872, y - 44, 184, 88, 18, accent)
      const quantity = item.full ? `共${item.count}件` : '×' + item.count
      label(quantity, 964, y, item.full ? 47 : 64, 'white', 162, 800, 'center')
    }, signal)

    const y = height - footer / 2
    box(0, height - footer, width, footer, 0, ink)
    label(`合计 ${order.orderCount} 件`, 32, y, 48, 'white', 480)
    label(currency.format(order.orderTotal), 1048, y, 62, 'white', 500, 800, 'right')
  }, signal)
}
