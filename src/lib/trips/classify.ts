import type { TripSlot } from "@/types/database";

/**
 * A trip counts as "đi tỉnh xa" when either:
 *
 * - it goes to a single stop more than this many kilometres away — the
 *   rider's own rule (20/11/2026). One stop is the tell: a run to another
 *   province is a dedicated trip, not part of a round. Measured on
 *   total_straight_km, the same straight-line figure the app shows
 *   everywhere, so the badge agrees with the number printed next to it; or
 * - any of its stops is a company filed in a group the rider marked "tỉnh xa"
 *   (29/12/2026), whatever the distance and however many stops.
 */
export const FAR_TRIP_MIN_KM = 60;

export function isFarTrip(
  stopCount: number,
  totalStraightKm: number,
  callsAtFarGroup = false,
): boolean {
  return (
    callsAtFarGroup || (stopCount === 1 && totalStraightKm > FAR_TRIP_MIN_KM)
  );
}

type Classifiable = {
  slot: TripSlot;
  is_far: boolean;
  sample_count: number;
};

export type SlotMark = "none" | "trip" | "far";

/** What the calendar draws under one date. */
export type DayMarks = {
  morning: SlotMark;
  afternoon: SlotMark;
  /** Any stop that day had a sample taken. */
  sample: boolean;
};

export function dayMarks(trips: Classifiable[]): DayMarks {
  const slot = (s: TripSlot): SlotMark => {
    const inSlot = trips.filter((t) => t.slot === s);
    if (inSlot.length === 0) return "none";
    return inSlot.some((t) => t.is_far) ? "far" : "trip";
  };
  return {
    morning: slot("morning"),
    afternoon: slot("afternoon"),
    sample: trips.some((t) => t.sample_count > 0),
  };
}

/** The four counts at the top of the calendar, for the month shown. */
export type MonthSummary = {
  trips: number;
  stops: number;
  far: number;
  samples: number;
};

export function monthSummary(
  trips: { stop_count: number; is_far: boolean; sample_count: number }[],
): MonthSummary {
  return {
    trips: trips.length,
    stops: trips.reduce((n, t) => n + t.stop_count, 0),
    far: trips.filter((t) => t.is_far).length,
    samples: trips.reduce((n, t) => n + t.sample_count, 0),
  };
}

/**
 * A trip's stop names for its card: all of them when they fit, otherwise the
 * first and the last with the count of those in between — a long round would
 * otherwise wrap into an unreadable block of "→".
 */
export function routeSummary(
  names: string[],
  maxShown = 3,
): { shown: string[]; hidden: number } {
  if (names.length <= maxShown) return { shown: names, hidden: 0 };
  return {
    shown: [names[0], names[names.length - 1]],
    hidden: names.length - 2,
  };
}

/** Index of the first stop not yet delivered, or -1 when all are. */
export function nextStopIndex(delivered: boolean[]): number {
  return delivered.findIndex((d) => !d);
}
