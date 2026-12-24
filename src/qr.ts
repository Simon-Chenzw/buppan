import { encode } from 'uqr'

const border = 4

export function encodeQr(link: string) {
  return encode(link, { ecc: 'M', border })
}

// Keep the quiet zone and integer modules even when the whole list is scaled down.
export function drawQr(ctx: CanvasRenderingContext2D, qr: ReturnType<typeof encodeQr>,
  x: number, y: number, side: number, colors?: readonly string[]) {
  const { data, size } = qr
  const { a, d } = ctx.getTransform()
  const step = Math.floor(Math.min(a, d) * side / size)
  if (!step) throw new Error('图片尺寸不足以绘制二维码。')
  ctx.save()
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  if (colors && ctx.roundRect) ctx.roundRect(x, y, side, side, 22)
  else ctx.rect(x, y, side, side)
  ctx.fill()
  ctx.resetTransform()
  ctx.translate(Math.round((x + side / 2) * a - step * size / 2),
    Math.round((y + side / 2) * d - step * size / 2))
  ctx.scale(step, step)
  ctx.fillStyle = '#0c1a30'
  if (colors) {
    const gradient = ctx.createLinearGradient(border, border, size - border, size - border)
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
    ctx.fillStyle = gradient
  }

  const last = size - border - 7
  const eyes = [[border, border], [last, border], [border, last]]
  const rounded = colors && typeof ctx.roundRect === 'function'
  ctx.beginPath()
  data.forEach((row, j) => row.forEach((dark, i) => {
    if (!dark) return
    if (!rounded) {
      ctx.rect(i, j, 1, 1)
      return
    }
    if (eyes.some(([u, v]) => i >= u && i < u + 7 && j >= v && j < v + 7)) return
    // Round exposed corners only. Leave the alternating timing marks square.
    const r = i === border + 6 || j === border + 6 ? 0 : 0.18
    const up = data[j - 1][i], down = data[j + 1][i]
    const left = row[i - 1], right = row[i + 1]
    ctx.roundRect(i, j, 1, 1, [up || left ? 0 : r, up || right ? 0 : r, down || right ? 0 : r, down || left ? 0 : r])
  }))
  if (rounded) {
    for (const [u, v] of eyes) {
      ctx.roundRect(u, v, 7, 7, 1.35)
      ctx.roundRect(u + 1, v + 1, 5, 5, 0.75)
      ctx.roundRect(u + 2, v + 2, 3, 3, 0.55)
    }
  }
  ctx.fill('evenodd')
  ctx.restore()
}

export function qrDataUrl(link: string) {
  const qr = encodeQr(link)
  const canvas = document.createElement('canvas')
  const side = Math.ceil(800 / qr.size) * qr.size
  canvas.width = canvas.height = side
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  drawQr(ctx, qr, 0, 0, side)
  return canvas.toDataURL()
}
