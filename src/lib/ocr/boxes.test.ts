import { describe, expect, it } from "vitest";
import { boxFromDrag, boxPercent, paddedBox, replaceRegionRows } from "./boxes";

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

describe("boxFromDrag", () => {
  it("orders the corners whichever way the finger went, inside the photo", () => {
    expect(boxFromDrag({ x: 300, y: 80 }, { x: -20, y: 10 }, 1000, 50)).toEqual(
      { x0: 0, y0: 10, x1: 300, y1: 50 },
    );
  });
});

describe("replaceRegionRows", () => {
  const row = (name: string, y: number) => ({
    name,
    box: { x0: 100, y0: y, x1: 300, y1: y + 20 },
  });
  const rows = [row("a", 0), row("b", 50), row("c", 100), row("d", 150)];

  it("puts the new rows where the replaced ones were", () => {
    const r = replaceRegionRows(rows, { x0: 0, y0: 40, x1: 400, y1: 130 }, [
      row("B", 50),
    ]);
    expect(r.rows.map((x) => x.name)).toEqual(["a", "B", "d"]);
    expect(r.firstNew).toBe(1);
  });

  it("slots new rows into reading order when nothing was replaced", () => {
    const r = replaceRegionRows(rows, { x0: 500, y0: 90, x1: 900, y1: 140 }, [
      row("X", 95),
    ]);
    expect(r.rows.map((x) => x.name)).toEqual(["a", "b", "X", "c", "d"]);
    expect(r.firstNew).toBe(2);
  });
});
