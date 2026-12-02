import { buildDistanceMatrix } from "./haversine";
import { sortStopsNearestNeighbor } from "./nearest-neighbor";
import { OPTIMAL_MAX_STOPS, sortStopsOptimal } from "./optimal";
import { optimizeRoute } from "./optimize";
import type { LatLng, OptimizeResult, Stop } from "./types";

export type RoutePlan = {
  /**
   * What gets saved with a trip. Its legs and total are STRAIGHT-LINE km even
   * when the order came from road distances, so trips.total_straight_km keeps
   * meaning what its name says (owner's call, 02/12/2026).
   */
  result: OptimizeResult;
  /** What the result card shows. */
  display: {
    legsKm: number[];
    totalKm: number;
    distance: "road" | "straight";
  };
  /** True when the road matrix was missing or unusable. */
  usedFallback: boolean;
};

/**
 * The optimal-route experiment (ROUTE_ALGORITHM=optimal): orders the stops on
 * a road-distance matrix and returns both the saved and the shown numbers.
 *
 * `roadMeters` is OSRM's matrix over [start, ...stops], in metres. The start
 * doubles as the fixed end: the app has no end point, so coming back to the
 * start is the anchor that stops the search from ending wherever is cheapest.
 * That return leg only steers the order — it is not shown, not saved, and not
 * in the Maps link, which still ends at the last delivery.
 *
 * Up to OPTIMAL_MAX_STOPS stops, every order is tried; above that, nearest-
 * first runs on the same road matrix. With no usable matrix, this is exactly
 * the nearest-first, straight-line optimizeRoute the app uses by default.
 */
export function planOptimalRoute(
  start: LatLng,
  stops: Stop[],
  roadMeters: number[][] | null,
): RoutePlan {
  const n = stops.length;
  const usable =
    roadMeters !== null &&
    roadMeters.length === n + 1 &&
    roadMeters.every((row) => row.length === n + 1);

  if (!usable) {
    const result = optimizeRoute({ start, stops });
    return {
      result,
      display: {
        legsKm: result.legsKm,
        totalKm: result.totalKm,
        distance: "straight",
      },
      usedFallback: true,
    };
  }

  if (n === 0) throw new Error("Phải có ít nhất một điểm đến");

  const exact = n <= OPTIMAL_MAX_STOPS;
  const order = exact
    ? sortStopsOptimal(roadMeters, { stopCount: n, end: 0 }).order
    : sortStopsNearestNeighbor(n, roadMeters, 0);

  const straight = buildDistanceMatrix([
    start,
    ...stops.map((s) => s.location),
  ]);
  const straightLegs: number[] = [];
  const roadLegs: number[] = [];
  let prev = 0;
  for (const i of order) {
    straightLegs.push(straight[prev][i]);
    roadLegs.push(roadMeters[prev][i] / 1000);
    prev = i;
  }

  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  return {
    result: {
      orderedStops: order.map((i) => stops[i - 1]),
      legsKm: straightLegs,
      totalKm: sum(straightLegs),
      method: exact ? "exact" : "heuristic",
    },
    display: { legsKm: roadLegs, totalKm: sum(roadLegs), distance: "road" },
    usedFallback: false,
  };
}
