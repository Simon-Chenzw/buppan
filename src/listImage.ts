import { drawRows, imageWidth as width, loadImage, renderPng } from './imageCanvas.ts'
import { imageOrder, type PurchaseScope } from './imageOrder.ts'
import { drawQr, encodeQr } from './qr.ts'
import { eventPath } from './routes.ts'
import { shareLink, shareOrigin } from './share.ts'
import { banner, listImageLayout, rail, right, shareFont, textLeft, wrapText } from './shareLayout.ts'
import { drawSharePhoto } from './sharePhoto.ts'
import type { Plan } from './usePlanner'

const fallback = {
  ink: '#152e59', sky: '#132d66', wash: '#21468b', qr: ['#067485', '#2055b0', '#6e40a0'],
  artLeft: 466, qrTop: 154, crop: undefined,
}

type Layout = ReturnType<typeof listImageLayout>
type Concert = Plan['concert']

function gradient(ctx: CanvasRenderingContext2D, x: number, end: number, startColor: string, endColor: string) {
  const fill = ctx.createLinearGradient(x, 0, end, 0)
  fill.addColorStop(0, startColor)
  fill.addColorStop(1, endColor)
  return fill
}

function measureText(ctx: CanvasRenderingContext2D) {
  return (value: string, size: number, weight = 700) => {
    ctx.font = shareFont(size, weight)
    return ctx.measureText(value).width
  }
}

function drawHeading(ctx: CanvasRenderingContext2D, concert: Concert, layout: Layout,
  total: string, qr: ReturnType<typeof encodeQr>, cover?: HTMLImageElement) {
  const theme = concert.shareImage ?? fallback
  const { ink, sky, wash, artLeft, crop } = theme
  const { head, side, qrLeft, summaryRight, names, stacked, titleWidth, amountWidth } = layout
  const measure = measureText(ctx)
  function text(value: string, x: number, y: number, size: number, color: string, max: number,
    weight = 700, align: CanvasTextAlign = 'left') {
    const fit = Math.min(size, Math.max(30, Math.floor(size * max / measure(value, size, weight))))
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = shareFont(fit, weight)
    ctx.fillText(value, x, y, max)
  }

  ctx.fillStyle = gradient(ctx, 0, 418, sky, wash)
  ctx.fillRect(0, 0, width, banner)
  if (cover) {
    const w = width - artLeft
    const sw = crop?.width ?? Math.min(cover.naturalWidth, cover.naturalHeight * w / banner)
    const sh = sw * banner / w
    ctx.drawImage(cover, crop?.x ?? (cover.naturalWidth - sw) / 2, crop?.y ?? (cover.naturalHeight - sh) / 2,
      sw, sh, artLeft, 0, w, banner)
    ctx.fillStyle = gradient(ctx, artLeft, artLeft + 65, wash, wash + '00')
    ctx.fillRect(artLeft, 0, 65, banner)
  }
  const titleSpace = artLeft - 42
  const show = wrapText(concert.name, titleSpace, v => measure(v, 35))
  const nameSize = show.length === 1 ? 49 : Math.min(40, 120 / show.length)
  show.forEach((line, i) => text(line, 44, (show.length === 1 ? 89 : 78) + (i - (show.length - 1) / 2) * nameSize,
    nameSize, 'white', titleSpace))
  if (concert.edition) text(concert.edition, 46, 161, 38, 'white', 135)
  const dateX = concert.edition ? 195 : 46
  text(concert.dateLabel, dateX, 164, 37, '#edfbff', artLeft - dateX + 10, 500)

  // Reserve the entire QR above the merchandise, even on a one-item list.
  drawQr(ctx, qr, qrLeft, head - side - 12, side, theme.qr)
  const cy = (banner + head) / 2
  if (stacked) {
    names.forEach((line, i) => text(line, 46, cy - 37 + (i - (names.length - 1) / 2) * 48,
      names.length === 1 ? 43 : 36, ink, summaryRight - 46))
    const totalY = cy + 36 + (names.length - 1) * 21
    text('合计', 46, totalY, 34, ink, 84, 500)
    text(total, 136, totalY, 56, concert.themeColor, summaryRight - 136)
  } else {
    text(names[0], 46, cy - 3, 48, ink, titleWidth)
    text('合计', summaryRight - amountWidth - 21, cy, 34, ink, 84, 500, 'right')
    text(total, summaryRight, cy, 60, concert.themeColor, amountWidth + 1, 700, 'right')
  }
  ctx.fillStyle = ink + '22'
  ctx.fillRect(0, head - 2, width, 2)
}

async function drawItems(ctx: CanvasRenderingContext2D, concert: Concert, layout: Layout, signal?: AbortSignal) {
  const { ink, qr, wash } = concert.shareImage ?? fallback
  const { head, layoutHeight, items } = layout
  const tint = ctx.createLinearGradient(0, head, rail, layoutHeight)
  tint.addColorStop(0, qr[0] + '13')
  tint.addColorStop(0.52, concert.themeColor + '12')
  tint.addColorStop(1, qr[2] + '0f')
  ctx.fillStyle = tint
  ctx.fillRect(0, head, rail, layoutHeight - head)

  ctx.textBaseline = 'alphabetic'
  function write(value: string, x: number, y: number, size: number, color: string, weight = 700,
    align: CanvasTextAlign = 'left') {
    ctx.font = shareFont(size, weight)
    ctx.textAlign = align
    ctx.fillStyle = color
    const m = ctx.measureText(value)
    ctx.fillText(value, x, Math.round(y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2))
    return m.width
  }
  await drawRows(items, (item, index, photo) => {
    const { top, mid, count, titles, details, extent, colors, swatchWidth } = item
    if (index) {
      ctx.fillStyle = wash + '26'
      ctx.fillRect(textLeft, top - 1, right - textLeft, 2)
    }
    drawSharePhoto(ctx, photo, item.image, rail / 2, mid)
    const qty = write(String(count), right, mid, 64, concert.themeColor, 700, 'right')
    write('×', right - qty - 12, mid, 45, concert.themeColor, 500, 'right')
    let y = mid - extent / 2 + 30
    for (const title of titles) {
      write(title, textLeft, y, 49, ink)
      y += 60
    }
    y += 6
    colors.forEach((color, i) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(textLeft + 12 + i * (swatchWidth - 10) / colors.length, y, 12, 0, 2 * Math.PI)
      ctx.fill()
    })
    for (const detail of details) {
      write(detail, textLeft + swatchWidth, y, 40, ink + 'c7', 500)
      y += 52
    }
  }, signal)
}

export async function createListImage(plan: Plan, sender: string, signal?: AbortSignal,
  scope: PurchaseScope = 'mine'): Promise<File> {
  signal?.throwIfAborted()
  const { concert, currency } = plan
  const { rows, total } = imageOrder(plan, scope)
  if (!rows.length) throw new Error('请先选择商品。')

  // Freeze the QR and order together before loading any artwork. Shared group
  // images take viewers to the shop and never encode a participant's order.
  const grouped = scope === 'group'
  const origin = document.location.origin
  const link = grouped ? shareOrigin(origin) + eventPath(concert, 'shop')
    : shareLink(origin, concert, plan.me.selection.snapshot.value, sender)
  const qr = encodeQr(link)
  const title = (sender || '我') + (grouped ? '的代购清单' : '的清单')
  const amount = currency.formatToParts(total).map(part => part.type === 'currency'
    ? (concert.currency === 'JPY' ? '¥' : part.value) + ' ' : part.value).join('')
  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error('当前浏览器无法生成图片。')
  const layout = listImageLayout(rows, title, amount, qr.size, (concert.shareImage ?? fallback).qrTop, measureText(measure))
  const cover = await loadImage(concert.artwork, signal)
  const file = concert.id + (grouped ? '-group-list.png' : '-list.png')
  return renderPng(file, layout, async ctx => {
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, width, layout.layoutHeight)
    drawHeading(ctx, concert, layout, amount, qr, cover)
    await drawItems(ctx, concert, layout, signal)
  }, signal)
}
