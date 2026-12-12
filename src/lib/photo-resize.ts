/**
 * Player photos are saved small (docs/18, "Player photos").
 *
 * A face is shown at 32–112 px, so the picture that is stored is a 256 px
 * square: about 10 KB rather than the 2 MB a phone or a screenshot produces.
 * Images are served straight from Storage with no optimiser in front of them
 * (next.config.ts), so whatever is uploaded is exactly what visitors download.
 *
 * `scripts/player-photos.mjs` does the same for a folder of files at once.
 */

/** Side of a saved photo: a 112 px avatar on a 2× screen, with a little spare. */
export const PHOTO_SIZE = 256;

const QUALITY = 0.82;

/**
 * The square to keep: the full width of a portrait from the top, where the
 * face is, or the middle of a landscape. A small picture is never enlarged.
 */
export function photoCrop(
  width: number,
  height: number,
): { left: number; top: number; side: number; size: number } {
  const side = Math.min(width, height);
  return {
    left: Math.floor((width - side) / 2),
    top: 0,
    side,
    size: Math.min(side, PHOTO_SIZE),
  };
}

/**
 * Crop and shrink a picture in the browser, before it is uploaded. Throws when
 * the browser cannot read the file.
 *
 * The result is WebP. A browser that cannot write WebP (Safari) hands back a
 * PNG instead, which at this size is still small, so read `type` from the blob.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { left, top, side, size } = photoCrop(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No canvas to draw on.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, left, top, side, side, 0, 0, size, size);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", QUALITY),
    );
    if (!blob) throw new Error("The picture could not be saved.");
    return blob;
  } finally {
    bitmap.close();
  }
}
