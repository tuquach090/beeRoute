import type { LatLng } from "@/lib/route-optimizer/types";

/**
 * The public OSRM demo server: fine for trying the optimal-route experiment,
 * not for production — no uptime promise, roughly one request a second, and
 * only a car profile. Point OSRM_BASE_URL at a self-hosted instance for real
 * use. Every call sends the rider's stop coordinates to whoever runs it.
 */
export const DEFAULT_OSRM_BASE_URL = "https://router.project-osrm.org";

export const OSRM_TIMEOUT_MS = 5000;

type Options = {
  baseUrl: string;
  timeoutMs?: number;
  /** Injected in tests. */
  fetchImpl?: typeof fetch;
  /** Where a failure is reported. Defaults to console.warn. */
  warn?: (message: string) => void;
};

/**
 * Road distances in metres between every pair of points, from OSRM's Table
 * service, as D[from][to] in the order the points were given.
 *
 * Returns null — never throws — when OSRM is unreachable, slow, answers with
 * a code other than "Ok", or sends a matrix that is the wrong shape or has a
 * gap (a null cell means OSRM found no route between two points). The caller
 * then falls back to the straight-line order.
 *
 * Deliberately the Table service and not Trip: Trip was tried and returned a
 * route that did not begin at the start point even with source=first.
 */
export async function fetchRoadMatrix(
  points: LatLng[],
  {
    baseUrl,
    timeoutMs = OSRM_TIMEOUT_MS,
    fetchImpl = fetch,
    warn = console.warn,
  }: Options,
): Promise<number[][] | null> {
  // OSRM wants longitude FIRST — the reverse of Google Maps.
  const coords = points
    .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`)
    .join(";");
  const url = `${baseUrl.replace(/\/+$/, "")}/table/v1/driving/${coords}?annotations=distance`;

  let body: unknown;
  try {
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      warn(`[osrm] HTTP ${res.status}, dùng thuật toán cũ`);
      return null;
    }
    body = await res.json();
  } catch (e) {
    const reason =
      e instanceof Error && e.name === "TimeoutError"
        ? `hết ${timeoutMs}ms chờ`
        : e instanceof Error
          ? e.message
          : String(e);
    warn(`[osrm] không gọi được (${reason}), dùng thuật toán cũ`);
    return null;
  }

  const data = body as { code?: unknown; distances?: unknown };
  if (data.code !== "Ok") {
    warn(`[osrm] trả về code=${String(data.code)}, dùng thuật toán cũ`);
    return null;
  }

  const matrix = data.distances;
  const n = points.length;
  const valid =
    Array.isArray(matrix) &&
    matrix.length === n &&
    matrix.every(
      (row) =>
        Array.isArray(row) &&
        row.length === n &&
        row.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0),
    );
  if (!valid) {
    warn(
      "[osrm] ma trận khoảng cách sai kích thước hoặc có ô trống, dùng thuật toán cũ",
    );
    return null;
  }

  return matrix as number[][];
}
