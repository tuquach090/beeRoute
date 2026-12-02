/**
 * The "gần nhất trước" order (CLAUDE.md §6.2), moved here unchanged from
 * optimize.ts on 02/12/2026 so the optimal-route experiment can reuse it on a
 * road-distance matrix. Only the name changed; the logic must not.
 *
 * Matrix layout: index `START` is the start, 1..n are the stops. Returns the
 * stop indices in visiting order. Equal distances go to the stop listed
 * first, so the result is deterministic. Works on any distances, symmetric
 * or not, in any unit.
 */
export function sortStopsNearestNeighbor(
  n: number,
  matrix: number[][],
  START: number,
): number[] {
  const visited = new Array<boolean>(n + 1).fill(false);
  const order: number[] = [];
  let current = START;

  for (let step = 0; step < n; step++) {
    let nearest = -1;
    let nearestKm = Infinity;
    // Ascending index plus a strict `<` is what makes ties go to the stop
    // listed first.
    for (let node = 1; node <= n; node++) {
      if (visited[node]) continue;
      if (matrix[current][node] < nearestKm) {
        nearestKm = matrix[current][node];
        nearest = node;
      }
    }
    visited[nearest] = true;
    order.push(nearest);
    current = nearest;
  }

  return order;
}
