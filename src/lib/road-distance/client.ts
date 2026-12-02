import type { LatLng } from "@/lib/route-optimizer/types";
import type { RouteMatrixResponse } from "@/lib/route-algorithm";

/**
 * Longer than the server's own 5s OSRM timeout, so the server gets to give
 * up first and say so; this only covers the request never coming back.
 */
const REQUEST_TIMEOUT_MS = 8000;

/**
 * Browser side of the optimal-route experiment: asks our own route handler
 * for OSRM road distances over [start, ...stops]. Null on any failure — the
 * caller falls back to the default nearest-first order.
 */
export async function requestRoadMatrix(
  points: LatLng[],
): Promise<number[][] | null> {
  try {
    const res = await fetch("/api/route-matrix", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ points }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const body = (await res.json()) as RouteMatrixResponse;
    return body.ok ? body.distances : null;
  } catch {
    return null;
  }
}
