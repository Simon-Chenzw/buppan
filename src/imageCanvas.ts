// A missing photo must not prevent saving the item number, variant and price.
export function loadImage(url: string, signal?: AbortSignal) {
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

export const imageWidth = 1080

// Preserve the full layout but scale long lists below mobile canvas limits.
export function imageSize(layoutHeight: number) {
  const scale = Math.min(1, 16000 / layoutHeight, Math.sqrt(15000000 / (imageWidth * layoutHeight)))
  const width = Math.floor(imageWidth * scale)
  return { width, height: Math.ceil(layoutHeight * width / imageWidth), layoutHeight }
}

export async function renderPng(name: string, size: ReturnType<typeof imageSize>,
  draw: (ctx: CanvasRenderingContext2D) => Promise<void>, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  try {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('当前浏览器无法生成图片。')
    if (size.width !== imageWidth) ctx.scale(size.width / imageWidth, size.height / size.layoutHeight)
    ctx.imageSmoothingQuality = 'high'
    ctx.textBaseline = 'middle'
    await draw(ctx)
    signal?.throwIfAborted()
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片生成失败，请重试。')), 'image/png')
    })
    signal?.throwIfAborted()
    return new File([blob], name, { type: 'image/png' })
  } finally {
    canvas.width = canvas.height = 0
  }
}

// Avoid holding a full catalog of decoded photos alongside the long canvas.
export async function drawRows<T extends { image: string; thumbnail: string }>(
  rows: T[], draw: (row: T, index: number, photo: HTMLImageElement | undefined) => void, signal?: AbortSignal,
) {
  const batchSize = 8
  for (let i = 0; i < rows.length; i += batchSize) {
    signal?.throwIfAborted()
    const batch = rows.slice(i, i + batchSize)
    const photos = await Promise.all(batch.map(row => loadPhoto(row.image, row.thumbnail, signal)))
    signal?.throwIfAborted()
    batch.forEach((row, j) => draw(row, i + j, photos[j]))
  }
}

export function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片生成失败，请重试。')), 'image/png')
  })
}

export function painter(ctx: CanvasRenderingContext2D) {
  const font = (size: number, weight = 700) => `${weight} ${size}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  function textWidth(value: string, size: number) {
    ctx.font = font(size)
    return ctx.measureText(value).width
  }
  function label(value: string, x: number, y: number, size: number, color: string,
    maxWidth: number, weight = 700, align: CanvasTextAlign = 'left') {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = font(size, weight)
    ctx.fillText(value, x, y, maxWidth)
  }
  function box(x: number, y: number, w: number, h: number, radius: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, radius)
    else ctx.rect(x, y, w, h)
    ctx.fill()
  }
  return { label, box, textWidth }
}

export async function loadPhoto(url: string, thumbnail: string, signal?: AbortSignal) {
  const photo = await loadImage(url, signal)
  if (photo || signal?.aborted || url === thumbnail) return photo
  return loadImage(thumbnail, signal)
}

export function drawPhoto(ctx: CanvasRenderingContext2D, image: HTMLImageElement | undefined,
  x: number, y: number, width: number, height: number) {
  if (!image) {
    const { box, label } = painter(ctx)
    box(x, y, width, height, 20, '#eff4fb')
    label('暂无图片', x + width / 2, y + height / 2, 32, '#526987', width, 500, 'center')
    return
  }
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight)
  const w = image.naturalWidth * scale
  const h = image.naturalHeight * scale
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h)
}
