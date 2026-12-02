/**
 * Above this many stops the exhaustive search stops being instant on a phone
 * (10! = 3.6 million orders), and the caller falls back to
 * sortStopsNearestNeighbor on the same matrix.
 */
export const OPTIMAL_MAX_STOPS = 9;

export type OptimalOrder = {
  /** Stop indices (1..stopCount) in visiting order. */
  order: number[];
  /** Total of the route in the matrix's unit, end leg included if any. */
  total: number;
};

/**
 * The cheapest order through every stop, trying every permutation with
 * branch-and-bound: a partial route already costing as much as the best
 * complete one is abandoned.
 *
 * Matrix layout: index 0 is the start, 1..stopCount are the stops, `end` is
 * the fixed finish — a separate index, 0 to come back to the start, or null
 * to stop at the last delivery (the end leg is then left out of the total).
 *
 * Uses D[from][to] as given, so an asymmetric road matrix (one-way streets,
 * U-turns) is respected. On a tie the order found first wins: stops are tried
 * in ascending index, so the result is deterministic.
 */
export function sortStopsOptimal(
  D: number[][],
  { stopCount, end }: { stopCount: number; end: number | null },
): OptimalOrder {
  if (stopCount < 1) throw new Error("Phải có ít nhất một điểm đến");
  if (stopCount > OPTIMAL_MAX_STOPS) {
    throw new Error(`Vét cạn chỉ dùng cho tối đa ${OPTIMAL_MAX_STOPS} điểm`);
  }

  let best: number[] = [];
  let bestTotal = Infinity;
  const used = new Array<boolean>(stopCount + 1).fill(false);
  const route: number[] = [];

  function visit(prev: number, cost: number) {
    // Distances are never negative, so nothing below this branch can beat
    // the best route found so far.
    if (cost >= bestTotal) return;

    if (route.length === stopCount) {
      const total = end === null ? cost : cost + D[prev][end];
      if (total < bestTotal) {
        bestTotal = total;
        best = route.slice();
      }
      return;
    }

    for (let stop = 1; stop <= stopCount; stop++) {
      if (used[stop]) continue;
      used[stop] = true;
      route.push(stop);
      visit(stop, cost + D[prev][stop]);
      route.pop();
      used[stop] = false;
    }
  }

  visit(0, 0);
  return { order: best, total: bestTotal };
}
