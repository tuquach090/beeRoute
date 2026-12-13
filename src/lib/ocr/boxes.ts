/**
 * Placing a read line back on the photo it came from: the strip shown above
 * each row, and the frames drawn over the photo in the "Trên ảnh" view.
 * Boxes are in pixels of the image that was read (ReadResult.image).
 */

export type Box = { x0: number; y0: number; x1: number; y1: number };

/**
 * The box grown by a share of its own height on every side, clipped to the
 * image: the strip above a row shows a little margin, so a letter cut by the
 * box edge is still visible whole.
 */
export function paddedBox(
  box: Box,
  width: number,
  height: number,
  share = 0.3,
): Box {
  const pad = (box.y1 - box.y0) * share;
  return {
    x0: Math.max(0, box.x0 - pad),
    y0: Math.max(0, box.y0 - pad),
    x1: Math.min(width, box.x1 + pad),
    y1: Math.min(height, box.y1 + pad),
  };
}

/** The box as CSS percentages of the image, so it follows any zoom. */
export function boxPercent(
  box: Box,
  width: number,
  height: number,
): { left: string; top: string; width: string; height: string } {
  const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(3)}%`;
  return {
    left: pct(box.x0, width),
    top: pct(box.y0, height),
    width: pct(box.x1 - box.x0, width),
    height: pct(box.y1 - box.y0, height),
  };
}
