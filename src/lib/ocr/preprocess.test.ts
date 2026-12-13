import { describe, expect, it } from "vitest";
import {
  binarize,
  estimateSkew,
  fillRgba,
  readingScale,
  removeRules,
  rotateClockwise,
  rotatedSize,
  rotationMatrix,
  type Rotation,
} from "./preprocess";

/** Where the canvas transform sends a point. */
function apply(m: number[], x: number, y: number) {
  const [a, b, c, d, e, f] = m;
  return [a * x + c * y + e, b * x + d * y + f];
}

/** An RGBA image from a grey value per pixel. */
function rgba(
  width: number,
  height: number,
  grey: (x: number, y: number) => number,
) {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = grey(x, y);
      out[i + 3] = 255;
    }
  return out;
}

describe("rotation", () => {
  it("turns a quarter at a time and wraps", () => {
    const seen: Rotation[] = [0];
    for (let i = 0; i < 4; i++)
      seen.push(rotateClockwise(seen[seen.length - 1]));
    expect(seen).toEqual([0, 90, 180, 270, 0]);
  });

  it("swaps the sides on a quarter turn", () => {
    expect(rotatedSize(400, 300, 90)).toEqual({ width: 300, height: 400 });
    expect(rotatedSize(400, 300, 180)).toEqual({ width: 400, height: 300 });
  });

  it("lands every turned photo exactly on the canvas", () => {
    const w = 400;
    const h = 300;
    for (const r of [0, 90, 180, 270] as Rotation[]) {
      const size = rotatedSize(w, h, r);
      const corners = [
        [0, 0],
        [w, 0],
        [0, h],
        [w, h],
      ].map(([x, y]) => apply(rotationMatrix(r, w, h), x, y));
      const xs = corners.map((p) => Math.round(p[0]));
      const ys = corners.map((p) => Math.round(p[1]));
      expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, size.width]);
      expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, size.height]);
    }
  });

  it("turns clockwise: the photo's top-left goes to the top-right at 90°", () => {
    expect(apply(rotationMatrix(90, 400, 300), 0, 0)).toEqual([300, 0]);
    expect(apply(rotationMatrix(270, 400, 300), 0, 0)).toEqual([0, 400]);
  });
});

describe("readingScale", () => {
  it("brings a big frame down to reading size", () => {
    expect(readingScale(4800, 3000)).toBe(0.5);
  });

  it("enlarges a small frame, but only so far", () => {
    expect(readingScale(1200, 800)).toBe(2);
    expect(readingScale(200, 100)).toBe(2.5);
  });
});

describe("binarize", () => {
  it("keeps faint print on a page lit unevenly from one side", () => {
    // Paper fades from 250 on the left to 120 on the right (shadow); two
    // marks print 40 levels darker than the paper around them. One global
    // threshold cannot keep both and lose the shadow.
    // Marks small next to the comparison window, as letters are.
    const w = 1000;
    const h = 300;
    const paper = (x: number) => 250 - (130 * x) / w;
    const mark = (x: number, y: number) =>
      y >= 145 && y < 155 && ((x >= 100 && x < 110) || (x >= 850 && x < 860));
    const bin = binarize(
      rgba(w, h, (x, y) => paper(x) - (mark(x, y) ? 40 : 0)),
      w,
      h,
    );
    const at = (x: number, y: number) => bin[y * w + x];
    expect(at(105, 150)).toBe(0);
    expect(at(855, 150)).toBe(0);
    expect(at(105, 20)).toBe(255);
    expect(at(855, 20)).toBe(255);
    expect(at(500, 250)).toBe(255);
  });

  it("does not speckle a faintly textured background", () => {
    // ±4 grey levels of noise: below the minimum contrast for ink.
    const w = 80;
    const h = 80;
    const bin = binarize(
      rgba(w, h, (x, y) => 200 + ((x * 7 + y * 13) % 9) - 4),
      w,
      h,
    );
    expect(bin.every((v) => v === 255)).toBe(true);
  });
});

describe("removeRules", () => {
  it("erases table borders and leaves letters", () => {
    const w = 400;
    const h = 100;
    const bin = new Uint8ClampedArray(w * h).fill(255);
    for (let x = 0; x < w; x++) bin[50 * w + x] = 0; // a horizontal rule
    for (let y = 0; y < h; y++) bin[y * w + 10] = 0; // a vertical rule
    for (let y = 20; y < 40; y++) bin[y * w + 200] = 0; // a letter's stem
    const out = removeRules(bin, w, h);
    expect(out[50 * w + 300]).toBe(255);
    expect(out[80 * w + 10]).toBe(255);
    expect(out[30 * w + 200]).toBe(0);
  });
});

describe("estimateSkew", () => {
  /** Lines of "print" tilted by `deg`, as a binarized image. */
  function tilted(deg: number) {
    const w = 600;
    const h = 400;
    const slope = Math.tan((deg * Math.PI) / 180);
    const bin = new Uint8ClampedArray(w * h).fill(255);
    for (let row = 60; row < 340; row += 40) {
      for (let x = 20; x < w - 20; x++) {
        // Dashes, like words with gaps between them.
        if (x % 50 > 38) continue;
        const y = Math.round(row + x * slope);
        for (let t = 0; t < 6; t++) if (y + t < h) bin[(y + t) * w + x] = 0;
      }
    }
    return { bin, w, h };
  }

  it("measures lines sloping down to the right as positive", () => {
    const { bin, w, h } = tilted(3);
    expect(estimateSkew(bin, w, h)).toBeCloseTo(3, 0);
  });

  it("measures lines sloping up as negative", () => {
    const { bin, w, h } = tilted(-4.5);
    expect(estimateSkew(bin, w, h)).toBeCloseTo(-4.5, 0);
  });

  it("leaves level print and blank pages alone", () => {
    const { bin, w, h } = tilted(0);
    expect(estimateSkew(bin, w, h)).toBe(0);
    expect(estimateSkew(new Uint8ClampedArray(100).fill(255), 10, 10)).toBe(0);
  });
});

describe("fillRgba", () => {
  it("writes opaque black and white", () => {
    const out = new Uint8ClampedArray(8);
    fillRgba(new Uint8ClampedArray([0, 255]), out);
    expect([...out]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
});
