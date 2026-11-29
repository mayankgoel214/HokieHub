// Photos are shrunk on the phone before they leave it (decision 16): a 4 MB camera photo becomes
// a few hundred KB, which matters on campus Wi-Fi. The API decodes and re-encodes again anyway,
// so nothing here is trusted for safety; it is only for speed and for upright photos.

export const MAX_PHOTOS = 6;
export const LONG_SIDE = 1600;
/** Bigger than any phone camera photo; anything larger is not a photo a student means to post. */
const MAX_PICK_BYTES = 30 * 1024 * 1024;
const PICKABLE = new Set(["image/jpeg", "image/png", "image/heic", "image/heif", "image/webp"]);

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function pickable(file: { type: string; size: number }): boolean {
  return PICKABLE.has(file.type) && file.size <= MAX_PICK_BYTES;
}

export function roomLeft(existing: number): number {
  return Math.max(0, MAX_PHOTOS - existing);
}

/**
 * Draws the photo upright (the browser applies the camera's rotation tag) onto a canvas at most
 * 1600 pixels long, and returns a JPEG. The canvas has no metadata, so location never leaves
 * the phone either. Throws if this browser cannot read the format (HEIC on desktop Chrome).
 */
export async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitWithin(bitmap.width, bitmap.height, LONG_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("could not encode");
    return blob;
  } finally {
    bitmap.close();
  }
}
