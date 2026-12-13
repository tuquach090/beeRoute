/**
 * Cleaning a phone photo up before Tesseract reads it. Pure pixel maths on
 * an RGBA buffer, so the same code runs on a canvas in the browser and in
 * tests.
 *
 * Why: Tesseract binarises with one global threshold (Otsu). A delivery note
 * photographed through a plastic bag has glare in one corner, shadow in
 * another, and light-grey print — one threshold keeps the glare and loses the
 * print. Tried on the owner's sample photos (13/12/2026): handing Tesseract
 * the raw photo found 0 of 10 key strings; this cleaning plus cropping to the
 * slip found 7.
 */

export type Rotation = 0 | 90 | 180 | 270;

/** The next quarter turn clockwise. */
export function rotateClockwise(r: Rotation): Rotation {
  return ((r + 90) % 360) as Rotation;
}

/** Size of a width×height image once turned by `r`. */
export function rotatedSize(
  width: number,
  height: number,
  r: Rotation,
): { width: number; height: number } {
  return r === 90 || r === 270
    ? { width: height, height: width }
    : { width, height };
}

/**
 * The canvas transform [a, b, c, d, e, f] that draws an unrotated
 * width×height image turned clockwise by `r`, landing at the origin.
 */
export function rotationMatrix(
  r: Rotation,
  width: number,
  height: number,
): [number, number, number, number, number, number] {
  switch (r) {
    case 90:
      return [0, 1, -1, 0, height, 0];
    case 180:
      return [-1, 0, 0, -1, width, height];
    case 270:
      return [0, -1, 1, 0, 0, width];
    default:
      return [1, 0, 0, 1, 0, 0];
  }
}

/**
 * Longest edge of the image handed to Tesseract. Bigger reads small print
 * better but costs time on the phone; 2400 read the sample slips well at
 * about a second on a laptop.
 */
export const READ_LONG_EDGE = 2400;
/**
 * The second, smaller read (see mergeReads in layout.ts): headings twice the
 * size of the body text read cleanly here when they break apart at full
 * size. 0.4 was best on the owner's packing label; 0.5 and 0.65 still broke
 * "HOÀNG LONG".
 */
export const SECOND_READ_SCALE = 0.4;

/** Upscaling past this only blurs: a tiny crop stays a tiny crop. */
export const MAX_UPSCALE = 2.5;

/** How much to scale a crop of this pixel size before reading it. */
export function readingScale(cropWidth: number, cropHeight: number): number {
  const longest = Math.max(cropWidth, cropHeight);
  if (!(longest > 0)) return 1;
  return Math.min(READ_LONG_EDGE / longest, MAX_UPSCALE);
}

/** Local window, as a share of the longest edge, for the adaptive threshold. */
const WINDOW_SHARE = 0.06;
/** A pixel is ink when this much darker than its surroundings… */
const DARKER_BY = 0.1;
/** …and at least this many grey levels darker, so faint paper texture and
 * the weave of a motorbike seat do not turn into speckles. */
const MIN_CONTRAST = 12;

/**
 * Black-and-white version of the image: each pixel compared with the mean of
 * its neighbourhood (Bradley's adaptive threshold, via an integral image), so
 * glare and shadow no longer matter. Returns one byte per pixel, 0 = ink,
 * 255 = paper.
 */
export function binarize(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
): Uint8ClampedArray {
  const n = width * height;
  const grey = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    grey[i] =
      0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  }

  // Integral image, one row and column of padding.
  const stride = width + 1;
  const sums = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += grey[y * width + x];
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
    }
  }

  const radius = Math.max(
    4,
    Math.round((Math.max(width, height) * WINDOW_SHARE) / 2),
  );
  const out = new Uint8ClampedArray(n);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const total =
        sums[y1 * stride + x1] -
        sums[y0 * stride + x1] -
        sums[y1 * stride + x0] +
        sums[y0 * stride + x0];
      const mean = total / ((x1 - x0) * (y1 - y0));
      const v = grey[y * width + x];
      out[y * width + x] =
        v < mean * (1 - DARKER_BY) && mean - v > MIN_CONTRAST ? 0 : 255;
    }
  }
  return out;
}

/** Ink runs longer than this share of the longest edge are rules, not text. */
const RULE_SHARE = 0.06;

/**
 * Erases long straight horizontal and vertical ink runs — the table borders
 * on a delivery note, the edge of a box — which Tesseract otherwise reads as
 * "|", "—" or joins into neighbouring letters. Anything that long cannot be
 * a stroke of a letter at reading size.
 */
export function removeRules(
  bin: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const minRun = Math.max(20, Math.round(Math.max(width, height) * RULE_SHARE));
  const out = bin.slice();

  for (let y = 0; y < height; y++) {
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const ink = x < width && bin[y * width + x] === 0;
      if (ink && start < 0) start = x;
      if (!ink && start >= 0) {
        if (x - start >= minRun)
          out.fill(255, y * width + start, y * width + x);
        start = -1;
      }
    }
  }
  for (let x = 0; x < width; x++) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      const ink = y < height && bin[y * width + x] === 0;
      if (ink && start < 0) start = y;
      if (!ink && start >= 0) {
        if (y - start >= minRun)
          for (let i = start; i < y; i++) out[i * width + x] = 255;
        start = -1;
      }
    }
  }
  return out;
}

/** Writes one-byte-per-pixel black and white back into an RGBA buffer. */
export function fillRgba(
  bin: Uint8ClampedArray,
  rgba: { [i: number]: number; length: number },
): void {
  for (let i = 0; i < bin.length; i++) {
    const v = bin[i];
    rgba[i * 4] = v;
    rgba[i * 4 + 1] = v;
    rgba[i * 4 + 2] = v;
    rgba[i * 4 + 3] = 255;
  }
}

/** Tilts checked when straightening, in degrees either way. */
const MAX_SKEW = 8;
const SKEW_STEP = 0.5;

/**
 * How many degrees the lines of print slope downwards to the right, found by
 * the projection-profile method: shear the ink by each candidate angle and
 * keep the one where ink piles up into the sharpest horizontal bands — that
 * is when the lines run level. A hand-held photo is always a little off, and
 * Tesseract reads a tilted line as broken pieces ("TY TNH H MAY HO" for
 * "CÔNG TY TNHH MAY HOÀNG LONG" at 3°).
 */
export function estimateSkew(
  bin: Uint8ClampedArray,
  width: number,
  height: number,
): number {
  // Every other pixel is plenty for a slope, and four times faster.
  const step = 2;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if (bin[y * width + x] === 0) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  if (xs.length === 0) return 0;

  // Bands as tall as the sampling step: with one-pixel bands a level line
  // only ever lands on every other band, which doubles its score and makes
  // 0° win every time.
  const margin =
    Math.ceil((width * Math.tan((MAX_SKEW * Math.PI) / 180)) / step) + 1;
  const bands = new Float64Array(Math.ceil(height / step) + 2 * margin);
  let best = 0;
  let bestScore = -1;
  for (let deg = -MAX_SKEW; deg <= MAX_SKEW + 1e-9; deg += SKEW_STEP) {
    const slope = Math.tan((deg * Math.PI) / 180);
    bands.fill(0);
    for (let i = 0; i < xs.length; i++) {
      bands[Math.round((ys[i] - xs[i] * slope) / step) + margin]++;
    }
    let score = 0;
    for (let i = 0; i < bands.length; i++) score += bands[i] * bands[i];
    // Ties go to the angle nearest level: no turn beats a needless one.
    if (
      score > bestScore * (1 + 1e-9) ||
      (Math.abs(score - bestScore) <= bestScore * 1e-9 &&
        Math.abs(deg) < Math.abs(best))
    ) {
      bestScore = score;
      best = deg;
    }
  }
  return Math.round(best * 10) / 10;
}
