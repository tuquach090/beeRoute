import { describe, expect, it } from "vitest";
import { planOptimalRoute } from "./plan";
import { optimizeRoute } from "./optimize";
import { haversineKm } from "./haversine";
import type { Stop } from "./types";

const stop = (id: string, lat: number, lng: number): Stop => ({
  id,
  label: id,
  location: { lat, lng },
});

const start = { lat: 10.82, lng: 106.79 };
const stops = [
  stop("a", 10.83, 106.79),
  stop("b", 10.84, 106.79),
  stop("c", 10.85, 106.79),
];

/**
 * A road matrix over [start, a, b, c] where coming back to the start is
 * cheap only from b — so the round trip should finish on b, which
 * nearest-first (a, b, c) never does.
 */
const road = [
  [0, 1000, 2000, 3000],
  [1000, 0, 1000, 2000],
  [500, 1000, 0, 1000], // b → start: the shortcut home
  [9000, 2000, 1000, 0],
];

describe("planOptimalRoute", () => {
  it("orders on the road matrix, with the start as the fixed end", () => {
    const plan = planOptimalRoute(start, stops, road);
    expect(plan.usedFallback).toBe(false);
    // a → c → b → (home via the b shortcut) = 1000 + 2000 + 1000 + 500.
    expect(plan.result.orderedStops.map((s) => s.id)).toEqual(["a", "c", "b"]);
    expect(plan.result.method).toBe("exact");
  });

  it("shows road km, without the leg back to the start", () => {
    const plan = planOptimalRoute(start, stops, road);
    expect(plan.display.distance).toBe("road");
    expect(plan.display.legsKm).toEqual([1, 2, 1]);
    expect(plan.display.totalKm).toBeCloseTo(4, 9);
  });

  it("saves straight-line km for the chosen order", () => {
    const plan = planOptimalRoute(start, stops, road);
    const [a, c, b] = plan.result.orderedStops.map((s) => s.location);
    const expected = [
      haversineKm(start, a),
      haversineKm(a, c),
      haversineKm(c, b),
    ];
    plan.result.legsKm.forEach((km, i) =>
      expect(km).toBeCloseTo(expected[i], 9),
    );
    expect(plan.result.totalKm).toBeCloseTo(
      expected.reduce((x, y) => x + y, 0),
      9,
    );
    // One leg per stop: the anchor leg home is never saved.
    expect(plan.result.legsKm).toHaveLength(3);
  });

  it("falls back to the old nearest-first order when OSRM failed", () => {
    const plan = planOptimalRoute(start, stops, null);
    expect(plan.usedFallback).toBe(true);
    expect(plan.display.distance).toBe("straight");
    expect(plan.result).toEqual(optimizeRoute({ start, stops }));
  });

  it("falls back when the matrix does not match the stops", () => {
    const plan = planOptimalRoute(start, stops, [
      [0, 1],
      [1, 0],
    ]);
    expect(plan.usedFallback).toBe(true);
  });

  it("uses nearest-first on the road matrix above the exhaustive limit", () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      stop(`s${i}`, 10.83 + i * 0.01, 106.79),
    );
    // Road distance = |i - j| km along a line, start at 0.
    const m = Array.from({ length: 11 }, (_, i) =>
      Array.from({ length: 11 }, (_, j) => Math.abs(i - j) * 1000),
    );
    const plan = planOptimalRoute(start, many, m);
    expect(plan.usedFallback).toBe(false);
    expect(plan.result.method).toBe("heuristic");
    expect(plan.result.orderedStops.map((s) => s.id)).toEqual(
      many.map((s) => s.id),
    );
  });
});
