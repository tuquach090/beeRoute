import { describe, expect, it, vi } from "vitest";
import { fetchRoadMatrix } from "./osrm";

const points = [
  { lat: 10.82, lng: 106.79 },
  { lat: 10.87, lng: 106.74 },
];
const okMatrix = [
  [0, 7500.5],
  [7600.25, 0],
];

function respond(body: unknown, init: { status?: number } = {}) {
  return vi.fn(
    async () =>
      new Response(JSON.stringify(body), { status: init.status ?? 200 }),
  ) as unknown as typeof fetch;
}

const quiet = () => vi.fn();

describe("fetchRoadMatrix", () => {
  it("asks the Table service with longitude first, start first", async () => {
    const fetchImpl = respond({ code: "Ok", distances: okMatrix });
    await fetchRoadMatrix(points, {
      baseUrl: "https://osrm.example/",
      fetchImpl,
      warn: quiet(),
    });
    const url = String(vi.mocked(fetchImpl).mock.calls[0][0]);
    expect(url).toBe(
      "https://osrm.example/table/v1/driving/106.790000,10.820000;106.740000,10.870000?annotations=distance",
    );
    expect(url).not.toContain("/trip/");
  });

  it("returns the matrix as given, asymmetry and all", async () => {
    const m = await fetchRoadMatrix(points, {
      baseUrl: "https://osrm.example",
      fetchImpl: respond({ code: "Ok", distances: okMatrix }),
      warn: quiet(),
    });
    expect(m).toEqual(okMatrix);
  });
});

describe("fetchRoadMatrix — every failure falls back (returns null and warns)", () => {
  async function failsWith(fetchImpl: typeof fetch, timeoutMs?: number) {
    const warn = quiet();
    const m = await fetchRoadMatrix(points, {
      baseUrl: "https://osrm.example",
      fetchImpl,
      warn,
      timeoutMs,
    });
    expect(m).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    return String(warn.mock.calls[0][0]);
  }

  it("when the network is down", async () => {
    const msg = await failsWith(
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }) as unknown as typeof fetch,
    );
    expect(msg).toContain("fetch failed");
  });

  it("when OSRM takes too long", async () => {
    // Never resolves on its own; only the abort signal can end it.
    const hang = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal!.reason),
          );
        }),
    ) as unknown as typeof fetch;
    const msg = await failsWith(hang, 30);
    expect(msg).toContain("30ms");
  });

  it("when OSRM answers with an HTTP error", async () => {
    const msg = await failsWith(
      respond({ message: "Too Many Requests" }, { status: 429 }),
    );
    expect(msg).toContain("429");
  });

  it('when the code is anything but "Ok"', async () => {
    const msg = await failsWith(respond({ code: "NoSegment" }));
    expect(msg).toContain("NoSegment");
  });

  it("when the matrix is the wrong size", async () => {
    await failsWith(respond({ code: "Ok", distances: [[0]] }));
  });

  it("when a pair has no route (null cell)", async () => {
    await failsWith(
      respond({
        code: "Ok",
        distances: [
          [0, null],
          [7600, 0],
        ],
      }),
    );
  });

  it("when the body is not JSON", async () => {
    await failsWith(
      vi.fn(
        async () => new Response("<html>bad gateway</html>"),
      ) as unknown as typeof fetch,
    );
  });
});
