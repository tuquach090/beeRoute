/**
 * The frame the rider drags over the photo before it is read: only the slip,
 * not the carpet, the bag's seam or the motorbike seat around it. On the
 * owner's sample photos (13/12/2026) cropping to the slip took the reader
 * from 2 to 7 of 10 key strings found. Pure geometry, in fractions of the
 * (rotated) photo so it does not care how big the preview is drawn.
 */

export type CropBox = { x: number; y: number; width: number; height: number };

export const FULL_CROP: CropBox = { x: 0, y: 0, width: 1, height: 1 };

/** Smallest frame, as a share of each side: big enough to grab again. */
export const MIN_CROP = 0.1;

/** Which part of the frame a finger is dragging. */
export type CropHandle = "move" | "nw" | "ne" | "sw" | "se";

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * The frame after dragging `handle` by (dx, dy), in fractions of the photo.
 * A corner moves its two edges and stops at MIN_CROP from the opposite ones;
 * "move" slides the whole frame and stops at the photo's edge.
 */
export function dragCrop(
  crop: CropBox,
  handle: CropHandle,
  dx: number,
  dy: number,
): CropBox {
  if (handle === "move") {
    return {
      ...crop,
      x: clamp(crop.x + dx, 0, 1 - crop.width),
      y: clamp(crop.y + dy, 0, 1 - crop.height),
    };
  }

  let left = crop.x;
  let top = crop.y;
  let right = crop.x + crop.width;
  let bottom = crop.y + crop.height;
  if (handle === "nw" || handle === "sw")
    left = clamp(left + dx, 0, right - MIN_CROP);
  else right = clamp(right + dx, left + MIN_CROP, 1);
  if (handle === "nw" || handle === "ne")
    top = clamp(top + dy, 0, bottom - MIN_CROP);
  else bottom = clamp(bottom + dy, top + MIN_CROP, 1);

  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * The same frame once the photo turns a quarter clockwise, so turning the
 * photo keeps the frame on the slip instead of resetting it.
 */
export function rotateCropClockwise(crop: CropBox): CropBox {
  return {
    x: 1 - (crop.y + crop.height),
    y: crop.x,
    width: crop.height,
    height: crop.width,
  };
}

/** The frame in pixels of a rotated photo of the given size. */
export function cropToPixels(
  crop: CropBox,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  const x = Math.round(crop.x * width);
  const y = Math.round(crop.y * height);
  return {
    x,
    y,
    width: Math.max(1, Math.min(width - x, Math.round(crop.width * width))),
    height: Math.max(1, Math.min(height - y, Math.round(crop.height * height))),
  };
}
