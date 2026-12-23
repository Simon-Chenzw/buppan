import { printedNumber, variantName } from './catalog.ts'
import type { Plan } from './usePlanner'

const width = 1080
const header = 276
const itemsTop = header + 112
const maxRows = 12
const footer = 162
const ink = '#13294c'
const muted = '#526987'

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

// A missing photo must not prevent saving the item number, variant and price.
function loadImage(url: string, signal?: AbortSignal) {
  return new Promise<HTMLImageElement | undefined>(resolve => {
    const image = new Image()
    const timer = setTimeout(cancel, 4000)
    function finish(result?: HTMLImageElement) {
      clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
      image.onload = image.onerror = null
      resolve(result)
    }
    function cancel() {
      finish()
      image.removeAttribute('src')
    }
    image.onload = () => finish(image)
    image.onerror = () => finish()
    signal?.addEventListener('abort', cancel, { once: true })
    image.src = url
  })
}

function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片生成失败，请重试。')), 'image/png')
  })
}

function painter(ctx: CanvasRenderingContext2D) {
  function label(value: string, x: number, y: number, size: number, color: string,
    maxWidth: number, weight = 700, align: CanvasTextAlign = 'left') {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = `${weight} ${size}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.fillText(value, x, y, maxWidth)
  }
  function box(x: number, y: number, w: number, h: number, radius: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius)
    else ctx.rect(x, y, w, h)
    ctx.fill()
  }
  return { label, box }
}

export async function createListImages(plan: Plan, sender: string, signal?: AbortSignal): Promise<File[]> {
  signal?.throwIfAborted()
  const { concert, currency, me } = plan
  // Capture the entire order before awaiting images. Every page describes the same snapshot.
  const lines = me.selection.lines.value
  const count = me.selection.count.value
  const total = me.selection.total.value
  if (!lines.length) throw new Error('请先选择商品。')
  const layout = listImageLayout(lines.length)
  const files: File[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('当前浏览器无法生成图片。')
  const { label, box } = painter(ctx)
  const accent = concert.themeColor
  const colors = Object.values(concert.members)
  const name = sender || '我'
  const artwork = loadImage(concert.artwork, signal)
  try {
    for (const [page, { start, end, rowHeight, height }] of layout.entries()) {
      signal?.throwIfAborted()
      const items = lines.slice(start, end)
      const photos = await Promise.all(items.map(async ({ product, variant }) => {
        const url = variant.image ?? product.image
        const image = await loadImage(url, signal)
        if (image || signal?.aborted || url === product.thumbnail.src) return image
        return loadImage(product.thumbnail.src, signal)
      }))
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
        // These crops follow the two hero layouts, leaving the title panel on the left.
        const kobe = concert.artworkLayout === 'kobe'
        ctx.drawImage(cover, kobe ? 410 : 290, kobe ? 66 : 28, kobe ? 755 : 910, kobe ? 320 : 386,
          430, 0, 650, header)
      }
      const shade = ctx.createLinearGradient(0, 0, width, 0)
      shade.addColorStop(0, '#0e2046')
      shade.addColorStop(0.4, '#19396c')
      shade.addColorStop(cover ? 0.52 : 1, '#19396c00')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, width, header)
      label(concert.name, 48, 60, 38, '#cfe6ff', 409)
      label(concert.location + '站物贩清单', 46, 135, 58, 'white', 420)
      label([concert.date.replaceAll('-', '.'), concert.day].filter(Boolean).join('   '), 48, 213, 37, 'white', 408)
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
        if (image) {
          const scale = size / Math.max(image.naturalWidth, image.naturalHeight)
          const w = image.naturalWidth * scale
          const h = image.naturalHeight * scale
          ctx.drawImage(image, 54 + (size - w) / 2, y - h / 2, w, h)
        } else {
          box(54, y - size / 2, size, size, 20, '#eff4fb')
          label('暂无图片', 54 + size / 2, y, 32, muted, size, 500, 'center')
        }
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
      label(`全单合计  ${count} 件`, 52, bottom + 78, 44, ink, 426)
      label(currency.format(total), 1024, bottom + 78, 64, accent, 524, 750, 'right')
      const blob = await png(canvas)
      signal?.throwIfAborted()
      files.push(new File([blob], `${concert.id}-list-${page + 1}.png`, { type: 'image/png' }))
    }
    return files
  } finally {
    // Release the backing store immediately on memory-constrained mobile browsers.
    canvas.width = canvas.height = 0
  }
}
