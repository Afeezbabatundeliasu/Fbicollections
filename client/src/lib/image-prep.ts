/**
 * Shrinks a photo in the browser before upload.
 *
 * Why: the API runs on Vercel, which refuses any request over ~4.5MB and cuts
 * the connection ("We could not reach the server"). Phone photos are often
 * 3–12MB. Resized to 2000px on the long edge at high JPEG quality, they are
 * usually 300–900KB and still sharper than anything the site displays.
 *
 * Small photos (already ≤2000px and ≤1.5MB) are sent untouched.
 */
const MAX_EDGE = 2000
const KEEP_IF_UNDER = 1.5 * 1024 * 1024
const HARD_LIMIT = 4 * 1024 * 1024
const QUALITY = 0.86

async function decode(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // from-image: respects the phone's rotation info, so portrait photos stay portrait
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { width: bmp.width, height: bmp.height, draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h), close: () => bmp.close() }
    } catch {
      /* fall back to <img> below */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('decode'))
      i.src = url
    })
    return { width: img.naturalWidth, height: img.naturalHeight, draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h), close: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new Error(`“${file.name}” couldn't be opened. Use a JPG, PNG or WEBP photo (iPhone: Settings → Camera → Formats → Most Compatible).`)
  }
}

export async function prepareImage(file: File): Promise<File> {
  const decoded = await decode(file)
  try {
    const { width, height } = decoded
    const scale = Math.min(1, MAX_EDGE / Math.max(width, height))
    const okType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    if (scale === 1 && file.size <= KEEP_IF_UNDER && okType) return file

    const w = Math.round(width * scale)
    const h = Math.round(height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.fillStyle = '#ffffff' // transparent PNG areas become white, not black, in JPEG
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    decoded.draw(ctx, w, h)

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob) return file
    if (blob.size > HARD_LIMIT) throw new Error(`“${file.name}” is still too large after resizing. Try a different photo.`)
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() })
  } finally {
    decoded.close()
  }
}
