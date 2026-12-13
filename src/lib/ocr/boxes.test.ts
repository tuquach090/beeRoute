import { describe, expect, it } from "vitest";
import { boxPercent, paddedBox } from "./boxes";

describe("paddedBox", () => {
  it("adds a margin of a share of the line height", () => {
    expect(
      paddedBox({ x0: 100, y0: 100, x1: 300, y1: 120 }, 1000, 500),
    ).toEqual({ x0: 94, y0: 94, x1: 306, y1: 126 });
  });

  it("stays inside the image", () => {
    expect(paddedBox({ x0: 2, y0: 1, x1: 999, y1: 41 }, 1000, 42)).toEqual({
      x0: 0,
      y0: 0,
      x1: 1000,
      y1: 42,
    });
  });
});

describe("boxPercent", () => {
  it("places a box in percentages of the image", () => {
    expect(
      boxPercent({ x0: 240, y0: 50, x1: 1200, y1: 100 }, 2400, 1000),
    ).toEqual({
      left: "10.000%",
      top: "5.000%",
      width: "40.000%",
      height: "5.000%",
    });
  });
});
