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
