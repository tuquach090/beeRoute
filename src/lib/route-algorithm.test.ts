import { describe, expect, it } from "vitest";
import {
  ROUTE_MATRIX_MAX_POINTS,
  parseRouteAlgorithm,
  routeMatrixRequestSchema,
} from "./route-algorithm";

describe("parseRouteAlgorithm", () => {
  it("defaults to nearest when unset or unknown", () => {
    expect(parseRouteAlgorithm(undefined)).toBe("nearest");
    expect(parseRouteAlgorithm("")).toBe("nearest");
    expect(parseRouteAlgorithm("fastest")).toBe("nearest");
    expect(parseRouteAlgorithm("nearest")).toBe("nearest");
  });

  it("turns optimal on, forgiving case and spaces", () => {
    expect(parseRouteAlgorithm("optimal")).toBe("optimal");
    expect(parseRouteAlgorithm(" Optimal ")).toBe("optimal");
  });
});

describe("routeMatrixRequestSchema", () => {
  const p = { lat: 10.82, lng: 106.79 };

  it("accepts a start and at least one stop", () => {
    expect(routeMatrixRequestSchema.safeParse({ points: [p, p] }).success).toBe(
      true,
    );
  });

  it("rejects a lone point, too many points, or coordinates off the map", () => {
    expect(routeMatrixRequestSchema.safeParse({ points: [p] }).success).toBe(
      false,
    );
    expect(
      routeMatrixRequestSchema.safeParse({
        points: Array(ROUTE_MATRIX_MAX_POINTS + 1).fill(p),
      }).success,
    ).toBe(false);
    expect(
      routeMatrixRequestSchema.safeParse({
        points: [p, { lat: 91, lng: 0 }],
      }).success,
    ).toBe(false);
  });
});
