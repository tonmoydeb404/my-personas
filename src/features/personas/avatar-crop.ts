/**
 * The avatar crop (spec 22): a picked image is cropped to a square in the browser before it is
 * uploaded, so the user — not a server-side center crop — decides what the avatar shows, and
 * the stored file is square, which lets previews serve it as-is (Appwrite Cloud's free plan
 * rejects image transformations with a 403). GIFs skip the crop: canvas re-encoding would drop
 * the animation.
 */

/** The edge of the square the crop produces — past every avatar render size (≤ 88px), small files. */
export const AVATAR_MAX_EDGE = 512

/**
 * The pixel edge of the output square for a crop area: the crop's short side, capped at
 * `AVATAR_MAX_EDGE`, never rounding down to nothing. Pure so the clamp is unit-tested.
 */
export function avatarOutputEdge(area: {
  width: number
  height: number
}): number {
  return Math.max(
    1,
    Math.min(AVATAR_MAX_EDGE, Math.round(Math.min(area.width, area.height))),
  )
}

/** Loads an image file through an `<img>`, so its EXIF orientation is applied while decoding. */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('unreadable'))
    }
    image.src = url
  })
}

/**
 * Renders the crop area to a square file. WebP is requested first (small files, keeps
 * transparency); where a browser can't encode WebP, `toBlob` falls back to PNG and the
 * extension follows the blob it actually produced.
 */
export async function cropToSquareFile(
  source: File,
  area: { x: number; y: number; width: number; height: number },
): Promise<File> {
  const image = await loadImage(source)
  const edge = avatarOutputEdge(area)
  const canvas = document.createElement('canvas')
  canvas.width = edge
  canvas.height = edge
  const context = canvas.getContext('2d')
  if (!context) throw new Error('unreadable')
  context.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    edge,
    edge,
  )
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.9),
  )
  if (!blob) throw new Error('unreadable')
  const stem = source.name.replace(/\.[^.]+$/, '')
  const extension =
    blob.type === 'image/png'
      ? 'png'
      : blob.type === 'image/jpeg'
        ? 'jpg'
        : 'webp'
  return new File([blob], `${stem}.${extension}`, { type: blob.type })
}
