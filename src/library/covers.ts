import { contentKey } from './blobs';
import { hasCover, saveCover } from './db';

const MAX_EDGE = 512;
const QUALITY = 0.8;

/** Embedded art is often several megabytes; Siren never shows it above 512px. */
async function shrink(image: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const small = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, 'image/webp', QUALITY),
  );
  return small && small.size < image.size ? small : image;
}

/** Stores a cover once, however many songs share it. Returns undefined for unreadable images. */
export async function storeCover(image: Blob): Promise<string | undefined> {
  const id = await contentKey(image);
  if (await hasCover(id)) return id;
  let small: Blob;
  try {
    small = await shrink(image);
  } catch {
    return undefined;
  }
  await saveCover(id, small);
  return id;
}
