/** Decoding, orienting, cropping and re-encoding pictures, all on-device. */
export const MAX_SIDE = 2048;
export const THUMB_SIDE = 400;

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class DecodeError extends Error {}

/** Decode a file with its EXIF orientation applied. */
export async function decodeImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error('empty');
    return img;
  } catch {
    throw new DecodeError('This picture could not be opened.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const sourceSize = (s: ImageBitmap | HTMLImageElement): { w: number; h: number } =>
  s instanceof HTMLImageElement
    ? { w: s.naturalWidth, h: s.naturalHeight }
    : { w: s.width, h: s.height };

function toBlob(c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise((r) => c.toBlob(r, type, q));
}

async function encode(c: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await toBlob(c, 'image/webp', quality);
  if (webp && webp.type === 'image/webp') return webp;
  const jpg = await toBlob(c, 'image/jpeg', quality);
  if (jpg) return jpg;
  throw new DecodeError('This picture could not be saved.');
}

function draw(src: CanvasImageSource, crop: Crop, max: number): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(crop.w, crop.h));
  const w = Math.max(1, Math.round(crop.w * scale)),
    h = Math.max(1, Math.round(crop.h * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  return c;
}

/** Crop, downscale to MAX_SIDE, and encode (WebP, or JPEG where WebP encoding isn't available). */
export async function processImage(
  src: ImageBitmap | HTMLImageElement,
  crop: Crop,
): Promise<{ image: Blob; thumb: Blob; width: number; height: number }> {
  const full = draw(src, crop, MAX_SIDE);
  const image = await encode(full, 0.88);
  const thumb = await encode(
    draw(full, { x: 0, y: 0, w: full.width, h: full.height }, THUMB_SIDE),
    0.8,
  );
  return { image, thumb, width: full.width, height: full.height };
}

/** Load a picture for play: decoded, at most MAX_SIDE on the long side. */
export async function loadForTexture(blob: Blob): Promise<ImageBitmap | HTMLCanvasElement> {
  const src = await decodeImage(blob);
  const { w, h } = sourceSize(src);
  if (Math.max(w, h) <= MAX_SIDE && src instanceof ImageBitmap) return src;
  return draw(src, { x: 0, y: 0, w, h }, MAX_SIDE);
}
