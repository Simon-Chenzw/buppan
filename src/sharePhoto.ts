import { drawPhoto } from './imageCanvas.ts'

type DrawFront = (ctx: CanvasRenderingContext2D, photo: HTMLImageElement) => void
type FrontView = [width: number, height: number, draw: DrawFront]

// Cast the shadow from the outline before clipping the original photo to it.
function outline(ctx: CanvasRenderingContext2D, path: Path2D, blur: number) {
  ctx.save()
  ctx.fillStyle = 'white'
  ctx.shadowColor = '#102c5542'
  ctx.shadowOffsetY = 5
  ctx.shadowBlur = blur
  ctx.fill(path)
  ctx.restore()
  ctx.clip(path)
}

function badge(x: number, y: number): FrontView {
  return [414, 540, (ctx, photo) => {
    const circle = new Path2D()
    circle.arc(0, 0, 147, 0, Math.PI * 2)
    ctx.scale(158 / 297, 158 / 297)
    outline(ctx, circle, 9)
    ctx.drawImage(photo, -x, -y)
  }]
}

function shirt(width: number, dx: number, dy: number): FrontView {
  return [width, 940, (ctx, photo) => {
    const front = new Path2D('M29 194 L143 81 Q166 56 202 46 L310 22 Q406 45 504 22 L617 46 ' +
      'Q661 53 686 80 L799 193 L716 320 L639 277 L637 729 L182 728 L185 279 L112 326 Z')
    ctx.scale(188 / 775, 188 / 775)
    ctx.translate(-414.5, -376.5)
    outline(ctx, front, 13)
    ctx.drawImage(photo, dx, dy)
  }]
}

const hk = '/events/mygo-9th-hk/'
const fronts: Record<string, FrontView> = {
  [hk + '10.webp']: [1040, 490, (ctx, photo) => {
    ctx.globalCompositeOperation = 'multiply'
    for (const [i, x] of [11, 224, 437, 646, 855].entries()) {
      ctx.drawImage(photo, x, 57, 86, 358, -112 + 46 * i, -83, 40, 166)
    }
  }],
  [hk + '15-white.webp']: shirt(1250, 0, 0),
  [hk + '15-black.webp']: shirt(1254, 5, 2),
}
for (let i = 1; i <= 5; i++) {
  fronts[hk + `10-${i}.webp`] = [388, 968, (ctx, photo) => {
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(photo, 20, 114, 174, 720, -23, -95, 46, 190)
  }]
  fronts[hk + `12-${i}.webp`] = i === 2 ? badge(207.5, 328) : badge(206, 329)
}

export function drawSharePhoto(ctx: CanvasRenderingContext2D, photo: HTMLImageElement | undefined,
  src: string, cx: number, cy: number) {
  ctx.save()
  // A fallback thumbnail can show the entire set, so never crop it as a variant.
  const [width, height, draw] = fronts[src] ?? []
  if (draw && photo && photo.naturalWidth === width && photo.naturalHeight === height) {
    ctx.translate(cx, cy)
    draw(ctx, photo)
  } else {
    if (photo) ctx.globalCompositeOperation = 'multiply'
    drawPhoto(ctx, photo, cx - 113, cy - 96, 226, 192)
  }
  ctx.restore()
}
