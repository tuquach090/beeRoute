import { describe, expect, it } from "vitest";
import { tripMapPoints } from "./map-points";

const stop = (
  id: string,
  sort_order: number,
  lat: number,
  lng: number,
  delivered_at: string | null = null,
) => ({
  id,
  sort_order,
  display_name: `Điểm ${id}`,
  address: "TP.HCM",
  lat,
  lng,
  delivered_at,
});

describe("tripMapPoints", () => {
  it("numbers the pins in route order, whatever order the rows came in", () => {
    const points = tripMapPoints([
      stop("c", 2, 10.9, 106.7),
      stop("a", 0, 10.8, 106.7),
      stop("b", 1, 10.85, 106.7),
    ]);
    expect(points.map((p) => [p.id, p.number])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
  });

  it("marks delivered stops", () => {
    const [p] = tripMapPoints([stop("a", 0, 10.8, 106.7, "2026-12-08T02:00Z")]);
    expect(p.delivered).toBe(true);
  });

  it("leaves out a stop with unusable coordinates without renumbering", () => {
    const points = tripMapPoints([
      stop("a", 0, 10.8, 106.7),
      stop("bad", 1, Number.NaN, 106.7),
      stop("c", 2, 10.9, 106.7),
    ]);
    // c stays pin 3, matching row 3 of the list.
    expect(points.map((p) => [p.id, p.number])).toEqual([
      ["a", 1],
      ["c", 3],
    ]);
  });

  it("carries each stop's contacts, dropping empty rows", () => {
    const [p] = tripMapPoints([
      {
        ...stop("a", 0, 10.8, 106.7),
        contacts: [
          { id: "c1", contact_name: "Bảo vệ", phone: "0901234567" },
          { id: "c2", contact_name: null, phone: null },
          { id: "c3", contact_name: "Kho", phone: null },
        ],
      },
    ]);
    expect(p.contacts.map((c) => c.id)).toEqual(["c1", "c3"]);
  });

  it("gives an empty contact list when the stop has none", () => {
    const [p] = tripMapPoints([stop("a", 0, 10.8, 106.7)]);
    expect(p.contacts).toEqual([]);
  });

  it("gives nothing for a trip with no stops", () => {
    expect(tripMapPoints([])).toEqual([]);
  });
});
