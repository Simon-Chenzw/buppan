import jsQR from 'jsqr'

function scan(canvas: HTMLCanvasElement, source: CanvasImageSource,
  x: number, y: number, width: number, height: number, scale: number) {
  const w = Math.round(width * scale)
  const h = Math.round(height * scale)
  if (w < 32 || h < 32) return
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('当前浏览器无法识别二维码。')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(source, x, y, width, height, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  return jsQR(data, w, h, { inversionAttempts: 'dontInvert' })?.data
}

export function readVideoQr(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  const { videoWidth: w, videoHeight: h } = video
  const side = Math.min(w, h)
  if (!side || video.readyState < 2) return
  // Match the centred square shown by the camera viewfinder.
  return scan(canvas, video, (w - side) / 2, (h - side) / 2, side, side, Math.min(1, 640 / side))
}

export async function readImageQr(blob: Blob) {
  const tooLarge = '图片过大，请截取二维码附近的区域后重试。'
  if (blob.size > 24 * 1024 * 1024) throw new Error(tooLarge)
  const canvas = document.createElement('canvas')
  const image = new Image()
  const url = URL.createObjectURL(blob)
  try {
    // Check dimensions before asking the browser to decode the full bitmap.
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('无法读取这张图片，请换一张清晰的二维码图片。'))
      image.src = url
    })
    const { naturalWidth: w, naturalHeight: h } = image
    if (w * h > 64_000_000) throw new Error(tooLarge)

    // Preserve the small code at the top right of a long poster or its phone
    // preview. Shrinking the entire list first can lose the code completely.
    if (h > w) {
      const code = scan(canvas, image, Math.floor(w / 2), 0, Math.ceil(w / 2),
        Math.min(h, Math.ceil(w * 1.6)), Math.min(3, 900 / w))
      if (code) return code
    }
    return scan(canvas, image, 0, 0, w, h, Math.min(w < 520 ? 2 : 1, 1280 / Math.max(w, h)))
  } finally {
    URL.revokeObjectURL(url)
    canvas.width = canvas.height = 0
  }
}
