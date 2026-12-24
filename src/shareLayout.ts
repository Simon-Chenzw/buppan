import { imageSize, imageWidth as width } from './imageCanvas.ts'
import type { imageOrder } from './imageOrder.ts'

type Rows = ReturnType<typeof imageOrder>['rows']
type Measure = (value: string, size: number, weight?: number) => number

export const rail = 280
export const textLeft = rail + 40
export const right = width - 52
export const banner = 236

export function shareFont(size: number, weight = 700) {
  return `${weight} ${size}px -apple-system, BlinkMacSystemFont, Arial, "PingFang SC", "Noto Sans CJK SC", sans-serif`
}

// Keep Latin words, sizes and joined emoji together. Break an oversized word
// only when it cannot fit on a line of its own.
export function wrapText(value: string, limit: number, measure: (s: string) => number) {
  if (!value) return []
  if (measure(value) <= limit) return [value]
  const segments = Intl.Segmenter
    ? Array.from(new Intl.Segmenter(undefined, { granularity: 'word' }).segment(value), v => v.segment)
    : Array.from(value)
  const parts = segments.flatMap(part => {
    if (measure(part) <= limit) return [part]
    return Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(part), v => v.segment) : Array.from(part)
  })
  const lines: string[] = []
  let line = ''
  for (const part of parts) {
    if (line && measure((line + part).trimEnd()) > limit) {
      lines.push(line.trimEnd())
      line = ''
    }
    line = (line + part).trimStart()
  }
  if (line) lines.push(line.trimEnd())
  // A greedy break can strand the last character of a product name. For two
  // lines, prefer a nearby space or the word boundary closest to the middle.
  if (lines.length === 2) {
    let best = Infinity
    let offset = 0
    for (const part of parts) {
      offset += part.length
      const a = value.slice(0, offset).trimEnd()
      const b = value.slice(offset).trimStart()
      if (!a || !b || /^[!！、,，.。)）·]/.test(b)) continue
      const longest = Math.max(measure(a), measure(b))
      const score = longest + (a.length + b.length < value.length ? 0 : limit * 0.15)
      if (longest <= limit && score < best) {
        lines[0] = a
        lines[1] = b
        best = score
      }
    }
  }
  return lines
}

// Measure the same strings and fonts as the export before allocating its canvas.
export function listImageLayout(rows: Rows, title: string, total: string, qrSize: number,
  qrTop: number, measure: Measure) {
  const side = qrSize * 5
  const qrLeft = width - side - 24
  const summaryRight = qrLeft - 38
  const amountWidth = Math.min(measure(total, 60), 332)
  const titleWidth = summaryRight - amountWidth - 168
  const stacked = measure(title, 38) > titleWidth
  const names = stacked ? wrapText(title, summaryRight - 46, v => measure(v, 34)) : [title]
  const head = Math.max(qrTop + side + 12, 406 + (names.length - 1) * 62)
  const qtyWidth = Math.max(...rows.map(row => measure(String(row.share.count), 64)))
  const available = right - textLeft - qtyWidth - 91
  let y = head
  const items = rows.map(({ image, thumbnail, title, share }) => {
    const { count, colors, detail } = share
    const swatchWidth = colors.length ? Math.min(colors.length * 32, 160) + 10 : 0
    const titles = wrapText(title, available, v => measure(v, 49))
    const details = wrapText(detail, available - swatchWidth, v => measure(v, 40, 500))
    const extent = titles.length * 60 + (details.length ? 10 + details.length * 52 : 0)
    const height = Math.max(228, extent + 66)
    const item = { image, thumbnail, count, colors, swatchWidth, titles, details, extent, top: y, mid: y + height / 2 }
    y += height
    return item
  })
  return {
    ...imageSize(y), items, head, names, stacked, titleWidth, amountWidth,
    summaryRight, qrLeft, side,
  }
}
