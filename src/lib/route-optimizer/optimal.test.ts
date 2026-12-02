import { describe, expect, it } from "vitest";
import { OPTIMAL_MAX_STOPS, sortStopsOptimal } from "./optimal";
import { sortStopsNearestNeighbor } from "./nearest-neighbor";

/**
 * A real OSRM road-distance matrix in metres, supplied by the rider on
 * 02/12/2026. Index 0 = warehouse, 1–5 = stops, 6 = home. Note it is not
 * symmetric: D[0][1] is 17381.2 but D[1][0] is 17695.5.
 */
const D = [
  [0, 17381.2, 20726.6, 23401.7, 27993.4, 27810, 10441.4],
  [17695.5, 0, 6036.2, 8711.3, 13303, 13119.6, 6020.6],
  [20483.5, 4553.8, 0, 4046.3, 8638, 8454.6, 10121.7],
  [22552.9, 6623.2, 2111.4, 0, 6193.3, 6009.9, 12191.1],
  [28500.5, 12570.8, 8058.9, 6166.6, 0, 183.4, 17691.9],
  [28317.1, 12387.4, 7875.5, 5983.2, 183.4, 0, 17508.5],
  [11496.1, 6051.9, 10920.2, 13595.3, 18187, 18003.6, 0],
];

/** Recomputes a route's length independently of the solver. */
function lengthOf(order: number[], end: number | null) {
  let total = 0;
  let prev = 0;
  for (const stop of order) {
    total += D[prev][stop];
    prev = stop;
  }
  return end === null ? total : total + D[prev][end];
}

describe("sortStopsOptimal — the rider's real matrix", () => {
  it("finds the shortest route home: 46845.8 m", () => {
    const r = sortStopsOptimal(D, { stopCount: 5, end: 6 });
    expect(r.total).toBeCloseTo(46845.8, 1);
    // [4,5,3,2,1] and [5,4,3,2,1] tie exactly; either is correct.
    expect([
      [4, 5, 3, 2, 1],
      [5, 4, 3, 2, 1],
    ]).toContainEqual(r.order);
    expect(lengthOf(r.order, 6)).toBeCloseTo(r.total, 6);
  });

  it("beats the nearest-first order on the same matrix by 4.5 km", () => {
    const nearest = sortStopsNearestNeighbor(5, D, 0);
    expect(nearest).toEqual([1, 2, 3, 5, 4]);
    expect(lengthOf(nearest, 6)).toBeCloseTo(51348.9, 1);

    const optimal = sortStopsOptimal(D, { stopCount: 5, end: 6 });
    expect(lengthOf(nearest, 6) - optimal.total).toBeCloseTo(4503.1, 1);
  });

  it("leaves the end leg out when there is no end point", () => {
    const r = sortStopsOptimal(D, { stopCount: 5, end: null });
    // Without a finish to come back to, nearest-first is already optimal here.
    expect(r.order).toEqual([1, 2, 3, 5, 4]);
    expect(r.total).toBeCloseTo(33657.0, 1);
    expect(lengthOf(r.order, null)).toBeCloseTo(r.total, 6);
  });

  it("can treat the start as the end, for a round trip", () => {
    const r = sortStopsOptimal(D, { stopCount: 5, end: 0 });
    expect(lengthOf(r.order, 0)).toBeCloseTo(r.total, 6);
  });

  it("is never beaten by any permutation", () => {
    const perms = (a: number[]): number[][] =>
      a.length <= 1
        ? [a]
        : a.flatMap((x, i) =>
            perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]),
          );
    for (const end of [6, 0, null]) {
      const best = Math.min(
        ...perms([1, 2, 3, 4, 5]).map((o) => lengthOf(o, end)),
      );
      expect(sortStopsOptimal(D, { stopCount: 5, end }).total).toBeCloseTo(
        best,
        6,
      );
    }
  });
});

describe("sortStopsOptimal — edges", () => {
  it("handles a single stop", () => {
    const r = sortStopsOptimal(D, { stopCount: 1, end: 6 });
    expect(r.order).toEqual([1]);
    expect(r.total).toBeCloseTo(17381.2 + 6020.6, 6);
  });

  it("refuses more stops than it can search", () => {
    const big = Array.from({ length: OPTIMAL_MAX_STOPS + 2 }, () =>
      new Array(OPTIMAL_MAX_STOPS + 2).fill(1),
    );
    expect(() =>
      sortStopsOptimal(big, { stopCount: OPTIMAL_MAX_STOPS + 1, end: null }),
    ).toThrow();
  });

  it("searches the maximum size quickly", () => {
    const n = OPTIMAL_MAX_STOPS;
    // Points on a line, so the answer is known: walk outwards in order.
    const pos = Array.from({ length: n + 1 }, (_, i) => i * 1000);
    const line = pos.map((a) => pos.map((b) => Math.abs(a - b)));
    const t0 = performance.now();
    const r = sortStopsOptimal(line, { stopCount: n, end: null });
    expect(r.order).toEqual(Array.from({ length: n }, (_, i) => i + 1));
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});
