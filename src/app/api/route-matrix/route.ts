import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_OSRM_BASE_URL,
  fetchRoadMatrix,
} from "@/lib/road-distance/osrm";
import {
  getRouteAlgorithm,
  routeMatrixRequestSchema,
  type RouteMatrixResponse,
} from "@/lib/route-algorithm";

/**
 * Road-distance matrix for the optimal-route experiment.
 *
 * Server-side so OSRM sees Vercel, not the rider's phone, and so the OSRM
 * address stays configuration (OSRM_BASE_URL) rather than something shipped
 * to the browser. The ordering itself still runs in the browser, on this
 * matrix (src/lib/route-optimizer/plan.ts).
 *
 * Any failure answers { ok: false } and the page falls back to the default
 * nearest-first order; this route never decides the order itself.
 */
export async function POST(request: Request) {
  const fail = (status: number) =>
    Response.json({ ok: false } satisfies RouteMatrixResponse, { status });

  // Off unless the switch says so, even though the page would not call it.
  if (getRouteAlgorithm() !== "optimal") return fail(404);

  // The middleware already guards this path; checking again here is the
  // same belt-and-braces as the (app) layout (CLAUDE.md §5.1).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail(401);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return fail(400);
  }
  const parsed = routeMatrixRequestSchema.safeParse(raw);
  if (!parsed.success) return fail(400);

  const distances = await fetchRoadMatrix(parsed.data.points, {
    baseUrl: process.env.OSRM_BASE_URL || DEFAULT_OSRM_BASE_URL,
  });
  if (!distances) return fail(502);

  return Response.json({ ok: true, distances } satisfies RouteMatrixResponse);
}
