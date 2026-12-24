import { drawPhoto, loadImage, loadPhoto, painter, png } from './imageCanvas.ts'
import { printedNumber, variantName } from './catalog.ts'
import type { PurchaseScope } from './purchaseImage'
import type { Plan } from './usePlanner'

const width = 1080
const header = 276
const itemsTop = header + 112
const maxRows = 12
const footer = 162
const ink = '#13294c'
const muted = '#526987'

// Balance the two lines by rendered width, preferring a space near the middle.
function showHeading(name: string, measure: (text: string) => number) {
  const width = measure(name)
  if (width <= 430 || !Intl.Segmenter) return [name]
  let split = 0
  let best = Infinity
  for (const { index, segment } of new Intl.Segmenter().segment(name)) {
    if (!index) continue
    const gap = Math.abs(measure(name.slice(0, index)) - width / 2)
    const score = segment.trim() ? gap : gap - width * 0.15
    if (score < best) {
      split = index
      best = score
    }
  }
  return [name.slice(0, split).trimEnd(), name.slice(split).trimStart()]
}

// The share sheet reserves this space while the image loads or the sender changes.
export function listImageLayout(length: number) {
  const pages = Math.ceil(length / maxRows)
  const rowHeight = length === 1 ? 348 : length === 2 ? 280 : 236
  // Balance the pages so one extra row never leaves an almost empty last image.
  const offset = (page: number) => Math.ceil(page * length / pages)
  return Array.from({ length: pages }, (_, page) => {
    const start = offset(page)
    const end = offset(page + 1)
    return { start, end, width, rowHeight, height: itemsTop + (end - start) * rowHeight + footer }
  })
}

export async function createListImages(plan: Plan, sender: string, signal?: AbortSignal,
  scope: PurchaseScope = 'mine'): Promise<File[]> {
  signal?.throwIfAborted()
  const { concert, currency, me } = plan
  // Capture the entire order before awaiting images. Every page describes the same snapshot.
  const combined = scope === 'group' ? plan.summary.value : undefined
  const lines = combined?.lines ?? me.selection.lines.value
  const count = combined?.count ?? me.selection.count.value
  const total = combined?.total ?? me.selection.total.value
  if (!lines.length) throw new Error('请先选择商品。')
  const name = sender || '我'
  const title = concert.edition + (combined ? '代购汇总' : '物贩清单')
  const totals = combined ? `合计  ${plan.orders.value.length} 人 · ${count} 件` : `全单合计  ${count} 件`
  const filePrefix = combined ? 'group-list' : 'list'
  const layout = listImageLayout(lines.length)
  const files: File[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('当前浏览器无法生成图片。')
  const { label, box, textWidth } = painter(ctx)
  const heading = showHeading(concert.name, text => textWidth(text, 38))
  const accent = concert.themeColor
  const colors = Object.values(concert.members)
  const artwork = loadImage(concert.artwork, signal)
  try {
    for (const [page, { start, end, rowHeight, height }] of layout.entries()) {
      signal?.throwIfAborted()
      const items = lines.slice(start, end)
      const photos = await Promise.all(items.map(({ product, variant }) =>
        loadPhoto(variant.image ?? product.image, product.thumbnail.src, signal)))
      const cover = await artwork
      signal?.throwIfAborted()
      const bottom = height - footer
      canvas.width = width
      canvas.height = height
      ctx.imageSmoothingQuality = 'high'
      ctx.textBaseline = 'middle'
      box(0, 0, width, canvas.height, 0, '#eff4fb')
      box(0, 0, width, header, 0, accent)
      if (cover) {
        // Keep the group visible beside the title panel.
        const [x, y, w, h] = concert.artworkLayout === 'yokohama' ? [0, 90, 1440, 611]
          : concert.artworkLayout === 'kobe' ? [410, 66, 755, 320] : [290, 28, 910, 386]
        ctx.drawImage(cover, x, y, w, h, 430, 0, 650, header)
      }
      const shade = ctx.createLinearGradient(0, 0, width, 0)
      shade.addColorStop(0, '#0e2046')
      shade.addColorStop(0.4, '#19396c')
      shade.addColorStop(cover ? 0.52 : 1, '#19396c00')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, width, header)
      if (heading.length === 1) label(heading[0], 48, 60, 38, '#cfe6ff', 409)
      else heading.forEach((line, i) => label(line, 48, 36 + i * 40, 35, '#cfe6ff', 409))
      label(title, 46, heading.length === 1 ? 135 : 145, 58, 'white', 420)
      label(concert.dateLabel, 48, 213, 37, 'white', 408)
      colors.forEach(({ color }, i) => box(i * width / colors.length, header, width / colors.length, 10, 0, color))
      label(name, 48, header + 63, Math.min(43, 790 / Array.from(name).length), ink, 785)
      label(layout.length > 1 ? `第 ${page + 1} / ${layout.length} 页` : `${lines.length} 款`, 1030, header + 63, 36, muted, 200, 600, 'right')
      box(30, itemsTop, 1020, bottom - itemsTop, 34, 'white')
      items.forEach(({ product, variant, count, subtotal }, index) => {
        const y = itemsTop + rowHeight * (index + 0.5)
        if (index) box(56, y - rowHeight / 2, 968, 2, 0, '#dce7f6')
        const image = photos[index]
        const size = Math.min(280, rowHeight - 42)
        const x = 84 + size
        drawPhoto(ctx, image, 54, y - size / 2, size, size)
        const code = printedNumber(variant) ?? product.id.padStart(2, '0')
        const style = concert.members[variant.style ?? '']?.name ?? variant.style
        const detail = [variantName({ ...variant, style }), product.series].filter(Boolean).join(' · ')
        const badge = 33 + code.length * 22
        box(x, y - 90, badge, 57, 13, '#eff4fb')
        label(code, x + badge / 2, y - 62, 34, accent, badge - 16, 700, 'center')
        label(product.shortName ?? product.name, x + badge + 18, y - 62, 43, ink, 862 - x - badge)
        label(detail, x, y + 4, 36, muted, 864 - x, 500)
        label('单价 ' + currency.format(variant.price), x, y + 66, 35, muted, 690 - x, 500)
        label('×' + count, 1014, y - 62, 50, accent, 122, 750, 'right')
        label(currency.format(subtotal), 1014, y + 64, 43, ink, 300, 700, 'right')
      })
      label(totals, 52, bottom + 78, 44, ink, 426)
      label(currency.format(total), 1024, bottom + 78, 64, accent, 524, 750, 'right')
      const blob = await png(canvas)
      signal?.throwIfAborted()
      files.push(new File([blob], `${concert.id}-${filePrefix}-${page + 1}.png`, { type: 'image/png' }))
    }
    return files
  } finally {
    // Release the backing store immediately on memory-constrained mobile browsers.
    canvas.width = canvas.height = 0
  }
}
