import { drawPhoto, drawRows, imageSize, imageWidth as width, loadImage, painter, renderPng } from './imageCanvas.ts'
import { imageOrder, type PurchaseScope } from './imageOrder.ts'
import type { Plan } from './usePlanner'

const header = 276
const itemsTop = header + 112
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
  const rowHeight = length === 1 ? 348 : length === 2 ? 280 : 236
  return { ...imageSize(itemsTop + length * rowHeight + footer), rowHeight }
}

export async function createListImage(plan: Plan, sender: string, signal?: AbortSignal,
  scope: PurchaseScope = 'mine'): Promise<File> {
  signal?.throwIfAborted()
  const { concert, currency } = plan
  // Capture the entire order before awaiting images.
  const combined = scope === 'group'
  const { rows, variants, count, total } = imageOrder(plan, scope)
  if (!rows.length) throw new Error('请先选择商品。')
  const name = sender || '我'
  const title = concert.edition + (combined ? '代购汇总' : '物贩清单')
  const totals = combined ? `合计  ${plan.orders.value.length} 人 · ${count} 件` : `全单合计  ${count} 件`
  const filePrefix = combined ? 'group-list' : 'list'
  const layout = listImageLayout(rows.length)
  const { rowHeight, layoutHeight: height } = layout
  const accent = concert.themeColor
  const colors = Object.values(concert.members)
  const cover = await loadImage(concert.artwork, signal)
  return renderPng(`${concert.id}-${filePrefix}.png`, layout, async ctx => {
    const { label, box, textWidth } = painter(ctx)
    const heading = showHeading(concert.name, text => textWidth(text, 38))
    const bottom = height - footer
    box(0, 0, width, height, 0, '#eff4fb')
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
    label(`${variants} 款`, 1030, header + 63, 36, muted, 200, 600, 'right')
    box(30, itemsTop, 1020, bottom - itemsTop, 34, 'white')
    await drawRows(rows, (item, index, image) => {
      const y = itemsTop + rowHeight * (index + 0.5)
      if (index) box(56, y - rowHeight / 2, 968, 2, 0, '#dce7f6')
      const size = Math.min(280, rowHeight - 42)
      const x = 84 + size
      drawPhoto(ctx, image, 54, y - size / 2, size, size)
      const { code, count, price, subtotal } = item
      const badge = 33 + code.length * 22
      box(x, y - 90, badge, 57, 13, '#eff4fb')
      label(code, x + badge / 2, y - 62, 34, accent, badge - 16, 700, 'center')
      label(item.title, x + badge + 18, y - 62, 43, ink, 842 - x - badge)
      label([item.detail, item.series].filter(Boolean).join(' · '), x, y + 4, 36, muted, 936 - x, 500)
      label('单价 ' + currency.format(price), x, y + 66, 35, muted, 690 - x, 500)
      label(item.full ? `共${count}件` : '×' + count, 1014, y - 62, item.full ? 44 : 50, accent, 146, 750, 'right')
      label(currency.format(subtotal), 1014, y + 64, 43, ink, 300, 700, 'right')
    }, signal)
    label(totals, 52, bottom + 78, 44, ink, 426)
    label(currency.format(total), 1024, bottom + 78, 64, accent, 524, 750, 'right')
  }, signal)
}
