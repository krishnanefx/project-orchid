// Shrinks a receipt photo in the browser, so people don't need another website to get it under
// the 10 MB limit. By default it redraws the photo at up to 2400 px on its longest side as a JPEG
// (a receipt filling the frame stays sharper than a typical office scan), and only steps the size
// and quality down if that still doesn't fit. Nothing leaves the device until the person submits
// the claim. It also turns iPhone HEIC photos into JPGs at full size (toJpgCopy), because Chrome
// and Edge on Windows can't open HEIC. Browsers that can't open HEIC themselves (most except Safari,
// and every iPhone browser) throw, and the form keeps the original.

import { compressedName } from "@/lib/receipts";

const LONGEST_SIDE = 2400;
const ATTEMPTS = 6;

type Decoded = { source: CanvasImageSource; width: number; height: number; done: () => void };

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
    } catch {
      // Fall through to <img>, which can open more formats in some browsers (HEIC in Safari)
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("This browser can't open that photo.");
  }
  return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) };
}

function toJpeg(image: Decoded, longestSide: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Can't draw the photo."));
  // JPEG has no transparency: put see-through parts of a PNG on white, not black
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Can't save the photo."))), "image/jpeg", quality)
  );
}

/** A JPEG copy of `file` that's at most `maxBytes`: up to `longestSide` px (2400 unless given) at
 *  `quality` (0.82 unless given). Throws if the browser can't open the file. */
export async function compressImage(
  file: File,
  maxBytes: number,
  { longestSide = LONGEST_SIDE, quality: startQuality = 0.82 }: { longestSide?: number; quality?: number } = {}
): Promise<File> {
  const image = await decode(file);
  try {
    let side = Math.min(longestSide, Math.max(image.width, image.height));
    let quality = startQuality;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      const blob = await toJpeg(image, side, quality);
      if (blob.size <= maxBytes) {
        return new File([blob], compressedName(file.name), { type: "image/jpeg", lastModified: Date.now() });
      }
      side = Math.round(side * 0.8);
      quality = Math.max(0.5, quality - 0.1);
    }
    throw new Error("Couldn't get the photo small enough.");
  } finally {
    image.done();
  }
}

/** The same photo as a JPG at full size and high quality, for HEIC photos (still at most `maxBytes`). */
export function toJpgCopy(file: File, maxBytes: number): Promise<File> {
  return compressImage(file, maxBytes, { longestSide: Infinity, quality: 0.9 });
}
