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

/** The box between two points dragged on the photo, clipped to it. */
export function boxFromDrag(
  a: { x: number; y: number },
  b: { x: number; y: number },
  width: number,
  height: number,
): Box {
  const clampX = (v: number) => Math.min(width, Math.max(0, v));
  const clampY = (v: number) => Math.min(height, Math.max(0, v));
  return {
    x0: clampX(Math.min(a.x, b.x)),
    y0: clampY(Math.min(a.y, b.y)),
    x1: clampX(Math.max(a.x, b.x)),
    y1: clampY(Math.max(a.y, b.y)),
  };
}

/** True when the middle of `box` lies inside `region`. */
export function centreInside(box: Box, region: Box): boolean {
  const x = (box.x0 + box.x1) / 2;
  const y = (box.y0 + box.y1) / 2;
  return x >= region.x0 && x <= region.x1 && y >= region.y0 && y <= region.y1;
}

/**
 * Rows after the rider re-read a region: the rows whose middle lies inside
 * it are replaced by the new ones, at the place of the first one replaced —
 * or, when none was, before the first row lower down the photo — so the
 * rows stay in reading order, which the result is built in.
 */
export function replaceRegionRows<T extends { box: Box }>(
  rows: T[],
  region: Box,
  fresh: T[],
): { rows: T[]; firstNew: number } {
  const kept: T[] = [];
  let at = -1;
  rows.forEach((row) => {
    if (centreInside(row.box, region)) {
      if (at < 0) at = kept.length;
    } else kept.push(row);
  });
  if (at < 0) {
    at = kept.findIndex((row) => row.box.y0 > region.y0);
    if (at < 0) at = kept.length;
  }
  return {
    rows: [...kept.slice(0, at), ...fresh, ...kept.slice(at)],
    firstNew: at,
  };
}
