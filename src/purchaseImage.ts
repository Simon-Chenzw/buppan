import { printedNumber, variantName } from './catalog.ts'
import { giftProgress } from './checkout.ts'
import { drawPhoto, loadPhoto, painter, png } from './imageCanvas.ts'
import type { Plan } from './usePlanner'

export type PurchaseScope = 'mine' | 'group'
const width = 1080
const top = 208
const gap = 20
const rowHeight = 420
const warningHeight = 62
const maxItems = 8
const ink = '#10264a'
const muted = '#506583'

// Freeze what the buyer needs at the counter. Never pass the roster, nicknames
// or per-person allocations to the renderer, even for a combined purchase.
export function purchaseImagePages(plan: Plan, scope: PurchaseScope) {
  const { concert, currency } = plan
  const combined = scope === 'group' ? plan.summary.value : undefined
  const selection = plan.me.selection
  const lines = combined?.lines ?? selection.lines.value.map(line => ({ ...line, warning: '' }))
  const orderCount = combined?.count ?? selection.count.value
  const orderTotal = combined?.total ?? selection.total.value
  const gift = giftProgress(orderTotal, concert.gift)
  const warnings = combined?.warnings ?? 0
  let note = ''
  if (warnings) {
    note = warnings + ' 种商品需分单' + (gift ? ' · 满赠按每笔实际金额计算' : '')
  } else if (gift) {
    note = gift.earned
      ? `单笔预计赠送 ${gift.name} × ${gift.earned} · ${gift.note}`
      : `再选 ${currency.format(gift.remaining)} 可获 1 ${gift.unit}${gift.name} · ${gift.note}`
  }
  const items = lines.map(line => {
    const { product, variant, count, subtotal } = line
    const style = concert.members[variant.style ?? '']?.name ?? variant.style
    return {
      id: variant.id, count, subtotal,
      code: printedNumber(variant) ?? product.id.padStart(2, '0'),
      title: product.shortName ?? product.name,
      detail: [variantName({ ...variant, style }), product.series].filter(Boolean).join(' · '),
      image: variant.image ?? product.image,
      thumbnail: product.thumbnail.src,
      warning: line.warning,
    }
  })
  const pages = Math.ceil(items.length / maxItems)
  // Balance by whole rows. A final odd item gets a full-width card.
  const rowCount = Math.ceil(items.length / 2)
  const offset = (i: number) => 2 * Math.ceil(i * rowCount / pages)
  return Array.from({ length: pages }, (_, index) => {
    const batch = items.slice(offset(index), offset(index + 1))
    const rows = []
    let bottom = top
    for (let i = 0; i < batch.length; i += 2) {
      const warning = !!(batch[i].warning || batch[i + 1]?.warning)
      const height = rowHeight + (warning ? warningHeight : 0)
      rows.push({ y: bottom, height })
      bottom += height + gap
    }
    return {
      scope, index, pages, items: batch, rows, bottom, width,
      height: bottom + 138 + (pages > 1 ? 58 : 0) + (note ? 60 : 0),
      count: batch.reduce((sum, item) => sum + item.count, 0),
      total: batch.reduce((sum, item) => sum + item.subtotal, 0),
      orderCount, orderTotal, note, warnings, currency,
      id: concert.id, name: concert.name, accent: concert.themeColor,
      colors: Object.values(concert.members).map(member => member.color),
      show: [concert.location + '站', concert.day].filter(Boolean).join(' '),
      date: concert.date.replaceAll('-', '.'),
    }
  })
}

export type PurchasePage = ReturnType<typeof purchaseImagePages>[number]

export async function renderPurchaseImage(page: PurchasePage, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const { items, accent, currency, height, index, pages, bottom } = page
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
    box(0, 0, width, height, 0, '#edf3fb')
    const shade = ctx.createLinearGradient(0, 0, width, 0)
    shade.addColorStop(0, '#0a2047')
    shade.addColorStop(1, accent)
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, 170)
    page.colors.forEach((color, i, all) => box(i * width / all.length, 170, width / all.length, 10, 0, color))
    label(page.name, 42, 46, 33, '#deebff', 680)
    label(page.date, 1036, 46, 33, 'white', 300, 600, 'right')
    const title = page.scope === 'group' ? '合并采购' : '个人采购'
    label(page.show + ' · ' + title, 40, 111, 51, 'white', 730)
    label(pages > 1 ? `第 ${index + 1} / ${pages} 页` : `${items.length} 款`, 1036, 110, 40, 'white', 246, 700, 'right')

    items.forEach((item, i) => {
      const { y, height: h } = page.rows[Math.floor(i / 2)]
      const wide = i % 2 === 0 && i + 1 === items.length
      const x = 30 + (i % 2) * 520
      const w = wide ? 1020 : 500
      const left = x + (wide ? 438 : 24)
      const right = x + w - 24
      box(x, y, w, h, 26, 'white')
      drawPhoto(ctx, photos[i], x + 24, y + (wide ? 24 : 98), wide ? 390 : w - 48, wide ? 372 : 202)
      const badgeWidth = Math.max(96, item.code.length * 25 + 32)
      const badgeTop = y + (wide ? 58 : 22)
      box(left, badgeTop, badgeWidth, 62, 14, '#edf3fb')
      label(item.code, left + badgeWidth / 2, badgeTop + 31, 39, ink, badgeWidth - 16, 750, 'center')
      const qtyWidth = Math.max(134, 74 + String(item.count).length * 34)
      box(right - qtyWidth, badgeTop - 6, qtyWidth, 74, 18, accent)
      label('×' + item.count, right - qtyWidth / 2, badgeTop + 30, 56, 'white', qtyWidth - 16, 800, 'center')
      label(item.title, left, y + (wide ? 185 : 338), wide ? 48 : 38, ink, right - left)
      label(item.detail, left, y + (wide ? 252 : 389), wide ? 38 : 30, muted, wide ? right - left : 273, 500)
      label(currency.format(item.subtotal), right, y + (wide ? 342 : 389), wide ? 48 : 33, ink, wide ? 490 : 168, 700, 'right')
      if (item.warning) {
        box(x + 16, y + rowHeight, w - 32, 48, 10, '#fff1d5')
        label(item.warning, x + w / 2, y + rowHeight + 24, 27, '#834407', w - 48, 650, 'center')
      }
    })

    let y = bottom + 66
    if (pages > 1) {
      label(`本页  ${page.count} 件`, 45, y - 26, 34, muted, 460, 600)
      label(currency.format(page.total), 1035, y - 26, 37, muted, 490, 600, 'right')
      y += 58
    }
    label(`全单合计  ${page.orderCount} 件`, 44, y, 43, ink, 460)
    label(currency.format(page.orderTotal), 1036, y, 61, accent, 514, 800, 'right')
    if (page.note) label(page.note, 45, y + 74, 31, page.warnings ? '#8c4611' : muted, 990, 600)
    const blob = await png(canvas)
    signal?.throwIfAborted()
    return new File([blob], `${page.id}-purchase-${page.scope}-${index + 1}.png`, { type: 'image/png' })
  } finally {
    canvas.width = canvas.height = 0
  }
}
