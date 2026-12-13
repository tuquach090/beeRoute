import { describe, expect, it } from "vitest";
import {
  FULL_CROP,
  MIN_CROP,
  cropToPixels,
  dragCrop,
  rotateCropClockwise,
} from "./crop";

const box = { x: 0.2, y: 0.2, width: 0.5, height: 0.4 };

describe("dragCrop", () => {
  it("moves one corner's two edges", () => {
    const r = dragCrop(box, "se", 0.1, 0.1);
    expect(r.x).toBeCloseTo(0.2);
    expect(r.y).toBeCloseTo(0.2);
    expect(r.width).toBeCloseTo(0.6);
    expect(r.height).toBeCloseTo(0.5);

    const l = dragCrop(box, "nw", -0.1, 0.05);
    expect(l.x).toBeCloseTo(0.1);
    expect(l.y).toBeCloseTo(0.25);
    expect(l.width).toBeCloseTo(0.6);
    expect(l.height).toBeCloseTo(0.35);
  });

  it("stops at the photo's edge", () => {
    expect(dragCrop(box, "nw", -1, -1)).toMatchObject({ x: 0, y: 0 });
    const r = dragCrop(box, "se", 5, 5);
    expect(r.x + r.width).toBeCloseTo(1);
    expect(r.y + r.height).toBeCloseTo(1);
  });

  it("never shrinks the frame below the minimum, or turns it inside out", () => {
    const r = dragCrop(box, "ne", -2, 2);
    expect(r.width).toBeCloseTo(MIN_CROP);
    expect(r.height).toBeCloseTo(MIN_CROP);
    expect(r.x).toBeCloseTo(0.2);
  });

  it("slides the whole frame without resizing it, inside the photo", () => {
    expect(dragCrop(box, "move", 0.1, -0.1)).toMatchObject({
      width: 0.5,
      height: 0.4,
    });
    const r = dragCrop(box, "move", 1, 1);
    expect(r.x).toBeCloseTo(0.5);
    expect(r.y).toBeCloseTo(0.6);
  });
});

describe("rotateCropClockwise", () => {
  it("keeps the frame on the same part of the photo", () => {
    // Top-left quarter of a photo turned clockwise is its top-right quarter.
    expect(
      rotateCropClockwise({ x: 0, y: 0, width: 0.5, height: 0.5 }),
    ).toEqual({ x: 0.5, y: 0, width: 0.5, height: 0.5 });
    // A tall strip on the left becomes a wide strip along the top.
    expect(rotateCropClockwise({ x: 0, y: 0, width: 0.2, height: 1 })).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 0.2,
    });
  });

  it("comes back after four turns", () => {
    let r = box;
    for (let i = 0; i < 4; i++) r = rotateCropClockwise(r);
    expect(r.x).toBeCloseTo(box.x);
    expect(r.y).toBeCloseTo(box.y);
    expect(r.width).toBeCloseTo(box.width);
    expect(r.height).toBeCloseTo(box.height);
  });
});

describe("cropToPixels", () => {
  it("maps fractions to whole pixels inside the photo", () => {
    expect(cropToPixels(FULL_CROP, 4032, 3024)).toEqual({
      x: 0,
      y: 0,
      width: 4032,
      height: 3024,
    });
    expect(cropToPixels(box, 1000, 500)).toEqual({
      x: 200,
      y: 100,
      width: 500,
      height: 200,
    });
  });
});
