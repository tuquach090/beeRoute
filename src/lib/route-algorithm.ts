import { z } from "zod";

/**
 * Which ordering the route page uses, from the ROUTE_ALGORITHM environment
 * variable — the ONLY place that choice is made, so switching back is a
 * config change, never a code change.
 *
 *   nearest  (default) gần nhất trước on straight-line distance, entirely in
 *            the browser, no network. The app as it has always been.
 *   optimal  every order tried on OSRM road distances, the start doubling as
 *            the fixed end (src/lib/route-optimizer/plan.ts). Falls back to
 *            nearest whenever OSRM fails.
 *
 * Anything else, including unset, means nearest.
 */
export type RouteAlgorithm = "nearest" | "optimal";

export function parseRouteAlgorithm(raw: string | undefined): RouteAlgorithm {
  return raw?.trim().toLowerCase() === "optimal" ? "optimal" : "nearest";
}

/** Server-side only: the variable is not NEXT_PUBLIC_, so the browser never sees it. */
export function getRouteAlgorithm(): RouteAlgorithm {
  return parseRouteAlgorithm(process.env.ROUTE_ALGORITHM);
}

/**
 * Body of POST /api/route-matrix: [start, ...stops]. Capped well under OSRM's
 * own table limit; a round has a dozen stops, not a hundred.
 */
export const ROUTE_MATRIX_MAX_POINTS = 26;

const coordinate = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const routeMatrixRequestSchema = z.object({
  points: z.array(coordinate).min(2).max(ROUTE_MATRIX_MAX_POINTS),
});

export type RouteMatrixResponse =
  { ok: true; distances: number[][] } | { ok: false };
