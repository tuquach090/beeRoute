import { describe, expect, it } from "vitest";
import {
  FAR_TRIP_MIN_KM,
  dayMarks,
  isFarTrip,
  monthSummary,
  nextStopIndex,
  routeSummary,
} from "./classify";

describe("isFarTrip", () => {
  it("is a single stop beyond the threshold", () => {
    expect(isFarTrip(1, 72.4)).toBe(true);
  });

  it("needs strictly more than the threshold", () => {
    expect(isFarTrip(1, FAR_TRIP_MIN_KM)).toBe(false);
    expect(isFarTrip(1, FAR_TRIP_MIN_KM + 0.1)).toBe(true);
  });

  it("is never a multi-stop round, however long", () => {
    expect(isFarTrip(2, 140)).toBe(false);
    expect(isFarTrip(6, 61)).toBe(false);
  });

  it("is not a short single drop", () => {
    expect(isFarTrip(1, 12)).toBe(false);
  });

  it("is any trip calling at a company in a group marked far", () => {
    expect(isFarTrip(1, 12, true)).toBe(true);
    expect(isFarTrip(6, 30, true)).toBe(true);
    expect(isFarTrip(6, 30, false)).toBe(false);
  });
});

describe("dayMarks", () => {
  it("marks nothing on an empty day", () => {
    expect(dayMarks([])).toEqual({
      morning: "none",
      afternoon: "none",
      sample: false,
    });
  });

  it("marks each slot on its own", () => {
    expect(
      dayMarks([{ slot: "morning", is_far: false, sample_count: 0 }]),
    ).toEqual({ morning: "trip", afternoon: "none", sample: false });
  });

  it("lets a far trip win the slot, even beside an ordinary one", () => {
    const marks = dayMarks([
      { slot: "afternoon", is_far: false, sample_count: 0 },
      { slot: "afternoon", is_far: true, sample_count: 0 },
    ]);
    expect(marks.afternoon).toBe("far");
  });

  it("flags the day when any trip took a sample", () => {
    const marks = dayMarks([
      { slot: "morning", is_far: false, sample_count: 0 },
      { slot: "afternoon", is_far: false, sample_count: 2 },
    ]);
    expect(marks.sample).toBe(true);
  });
});

describe("monthSummary", () => {
  it("counts trips, stops, far trips and samples", () => {
    expect(
      monthSummary([
        { stop_count: 6, is_far: false, sample_count: 2 },
        { stop_count: 1, is_far: true, sample_count: 0 },
        { stop_count: 4, is_far: false, sample_count: 1 },
      ]),
    ).toEqual({ trips: 3, stops: 11, far: 1, samples: 3 });
    expect(monthSummary([])).toEqual({
      trips: 0,
      stops: 0,
      far: 0,
      samples: 0,
    });
  });
});

describe("routeSummary", () => {
  it("shows every name when they fit", () => {
    expect(routeSummary(["A", "B", "C"])).toEqual({
      shown: ["A", "B", "C"],
      hidden: 0,
    });
  });

  it("keeps the first and last of a long round", () => {
    expect(routeSummary(["A", "B", "C", "D", "E"])).toEqual({
      shown: ["A", "E"],
      hidden: 3,
    });
  });
});

describe("nextStopIndex", () => {
  it("is the first stop not delivered, in route order", () => {
    expect(nextStopIndex([true, true, false, false])).toBe(2);
    expect(nextStopIndex([false, true])).toBe(0);
  });

  it("is -1 once everything is delivered", () => {
    expect(nextStopIndex([true, true])).toBe(-1);
    expect(nextStopIndex([])).toBe(-1);
  });
});
