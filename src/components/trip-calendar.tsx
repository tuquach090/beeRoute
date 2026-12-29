"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Moon,
  Plus,
  Sun,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";
import {
  addMonths,
  buildMonthGrid,
  parseIsoDate,
  weekContaining,
  weekdayMondayFirst,
  type YearMonth,
} from "@/lib/dates/vn-date";
import {
  dayMarks,
  monthSummary,
  routeSummary,
  type DayMarks,
  type SlotMark,
} from "@/lib/trips/classify";
import type { TripSummary } from "@/lib/trips/queries";
import type { TripSlot } from "@/types/database";

type Props = {
  month: YearMonth;
  today: string;
  /** Every trip in `month`, so tapping a day costs no round trip. */
  trips: TripSummary[];
  initialSelected: string;
};

/** A horizontal drag this long on the month changes the month. */
const SWIPE_PX = 60;

/**
 * The trips calendar (reworked 29/12/2026 from the owner-approved mockup):
 * a month summary on top, the month grid with a "Hôm nay" button and a swipe
 * to change month, then the chosen day's trips. Tapping a day scrolls its
 * trips into view, and once the month has scrolled away a single week row
 * stays pinned under the header so another day is still one tap away.
 */
export function TripCalendar({ month, today, trips, initialSelected }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState(initialSelected);
  const [folded, setFolded] = useState(false);
  const headingRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const byDay = useMemo(() => {
    const map = new Map<string, TripSummary[]>();
    for (const t of trips) {
      const list = map.get(t.trip_date) ?? [];
      list.push(t);
      map.set(t.trip_date, list);
    }
    return map;
  }, [trips]);

  const cells = useMemo(() => buildMonthGrid(month), [month]);
  const summary = useMemo(() => monthSummary(trips), [trips]);
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const monthLabel = vi.calendar.monthYear(
    vi.calendar.months[month.month - 1],
    month.year,
  );
  const todayMonth = parseIsoDate(today);
  const showingToday =
    todayMonth.year === month.year && todayMonth.month === month.month;

  // Fold to one week once the month heading has gone under the app header.
  useEffect(() => {
    const el = headingRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setFolded(!entry.isIntersecting && entry.boundingClientRect.top < 120),
      { rootMargin: "-56px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function pick(iso: string) {
    setSelected(iso);
    // After the render, so the day's trips are there to scroll to.
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  function goToday() {
    if (showingToday) pick(today);
    else router.push(`/trips?d=${today}`);
  }

  const dayButton = (iso: string, day: number, inMonth: boolean) => {
    const marks = dayMarks(byDay.get(iso) ?? []);
    const isSelected = iso === selected;
    const isToday = iso === today;
    return (
      <button
        key={iso}
        type="button"
        onClick={() => pick(iso)}
        aria-pressed={isSelected}
        aria-current={isToday ? "date" : undefined}
        aria-label={vi.calendar.dayLabel(day, marks)}
        className={cn(
          // 44px minimum so it is comfortably tappable one-handed.
          "flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg py-1 transition-colors",
          !inMonth && "text-muted-foreground/40",
          // A ring on a pale fill rather than a solid blue cell, so the
          // coloured marks underneath keep their meaning when selected.
          isSelected
            ? "bg-tint text-tint-foreground ring-primary ring-2"
            : "hover:bg-muted",
        )}
      >
        <span
          className={cn(
            "tnum text-sm",
            isToday && "text-primary font-bold",
            isSelected && "font-bold",
          )}
        >
          {day}
        </span>
        <DayMarksView marks={marks} />
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <SummaryTiles month={month} summary={summary} />

      <div
        className="bg-card touch-pan-y rounded-2xl border p-2"
        // Swipe sideways to change month. touch-pan-y leaves vertical
        // scrolling to the browser and hands horizontal drags to us.
        onPointerDown={(e) => {
          swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
            router.push(monthHref(dx < 0 ? next : prev));
          }
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >
        <div
          ref={headingRef}
          className="flex items-center justify-between gap-2"
        >
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={vi.calendar.prevMonth}
          >
            <Link href={monthHref(prev)}>
              <ChevronLeft className="size-5" />
            </Link>
          </Button>

          <h1 className="text-lg font-bold tracking-tight">{monthLabel}</h1>

          <Button
            asChild
            variant="ghost"
            size="icon"
            className="size-11"
            aria-label={vi.calendar.nextMonth}
          >
            <Link href={monthHref(next)}>
              <ChevronRight className="size-5" />
            </Link>
          </Button>
        </div>

        <div className="mb-1 flex items-center justify-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 rounded-full px-4"
            onClick={goToday}
          >
            {vi.calendar.today}
          </Button>
          <span className="text-muted-foreground text-xs">
            {vi.calendar.swipeHint}
          </span>
        </div>

        <WeekdayRow />
        <div className="grid grid-cols-7 gap-0.5">
          {cells.map((cell) => dayButton(cell.iso, cell.day, cell.inMonth))}
        </div>

        <Legend />
      </div>

      {folded && (
        <div
          className="bg-background/95 fixed inset-x-0 z-20 border-b backdrop-blur"
          style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
        >
          <div className="mx-auto max-w-md px-4 pt-1 pb-1.5">
            <WeekdayRow />
            <div className="grid grid-cols-7 gap-0.5">
              {weekContaining(selected).map((iso) => {
                const { year, month: m, day } = parseIsoDate(iso);
                return dayButton(
                  iso,
                  day,
                  year === month.year && m === month.month,
                );
              })}
            </div>
          </div>
        </div>
      )}

      <section
        ref={detailRef}
        // Clear the app header and the pinned week row when scrolled to.
        className="scroll-mt-40 space-y-3"
      >
        <DayDetail date={selected} trips={byDay.get(selected) ?? []} />
      </section>
    </div>
  );
}

function SummaryTiles({
  month,
  summary,
}: {
  month: YearMonth;
  summary: ReturnType<typeof monthSummary>;
}) {
  const tiles: { value: number; label: string; far?: boolean }[] = [
    { value: summary.trips, label: vi.calendar.summaryTrips },
    { value: summary.stops, label: vi.calendar.summaryStops },
    { value: summary.far, label: vi.calendar.summaryFar, far: true },
    { value: summary.samples, label: vi.calendar.summarySamples },
  ];
  return (
    <section aria-label={vi.calendar.summaryLabel(month.month, month.year)}>
      <h2 className="text-muted-foreground mb-1.5 text-xs font-semibold tracking-wide uppercase">
        {vi.calendar.summaryLabel(month.month, month.year)}
      </h2>
      <ul className="grid grid-cols-4 gap-1.5">
        {tiles.map((t) => (
          <li
            key={t.label}
            className="bg-card rounded-xl border px-1 py-2 text-center"
          >
            <span
              className={cn(
                "tnum block text-lg leading-6 font-bold",
                t.far && t.value > 0 && "text-far",
              )}
            >
              {t.value}
            </span>
            <span className="text-muted-foreground block text-[11px] leading-4 font-medium">
              {t.label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WeekdayRow() {
  return (
    <div className="grid grid-cols-7">
      {vi.calendar.weekdays.map((w) => (
        <div
          key={w}
          className="text-muted-foreground py-1 text-center text-xs font-semibold"
        >
          {w}
        </div>
      ))}
    </div>
  );
}

function monthHref(ym: YearMonth) {
  return `/trips?m=${ym.year}-${String(ym.month).padStart(2, "0")}`;
}

const SLOT_BAR: Record<SlotMark, string> = {
  none: "h-1 bg-border",
  trip: "h-1 bg-primary",
  // Thicker as well as red, so it does not rest on colour alone.
  far: "h-1.5 bg-far",
};

/**
 * Two bars under the date — left Sáng, right Chiều — red when that slot
 * went to a far province, plus a honey dot when a sample was taken that day.
 * Still legible in a ~48px cell on a 390px screen.
 */
function DayMarksView({ marks }: { marks: DayMarks }) {
  return (
    <span className="flex h-2 items-center gap-0.5" aria-hidden>
      <span className={cn("w-2.5 rounded-full", SLOT_BAR[marks.morning])} />
      <span className={cn("w-2.5 rounded-full", SLOT_BAR[marks.afternoon])} />
      {marks.sample && <SampleDot />}
    </span>
  );
}

/** Honey is 1.6:1 on white, so the ink ring is what makes it visible. */
function SampleDot() {
  return (
    <span className="bg-honey ring-foreground ml-0.5 size-1.5 rounded-full ring-1" />
  );
}

function Legend() {
  return (
    <ul className="text-muted-foreground mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t px-1 pt-2 text-xs">
      <li className="flex items-center gap-1.5">
        <span className="bg-primary h-1 w-2.5 rounded-full" aria-hidden />
        {vi.calendar.legendTrip}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="bg-far h-1.5 w-2.5 rounded-full" aria-hidden />
        {vi.calendar.legendFar}
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="flex">
          <SampleDot />
        </span>
        {vi.calendar.legendSample}
      </li>
    </ul>
  );
}

function DayDetail({ date, trips }: { date: string; trips: TripSummary[] }) {
  const { year, month, day } = parseIsoDate(date);
  const weekday =
    vi.calendar.weekdayNames[weekdayMondayFirst(year, month, day)];

  return (
    <>
      <h2 className="tnum font-bold">
        {weekday}, {day}/{month}/{year}
      </h2>

      {(["morning", "afternoon"] as const).map((slot) => (
        <SlotBlock
          key={slot}
          slot={slot}
          date={date}
          trips={trips
            .filter((t) => t.slot === slot)
            .sort((a, b) => a.slot_position - b.slot_position)}
        />
      ))}
    </>
  );
}

function SlotBlock({
  slot,
  date,
  trips,
}: {
  slot: TripSlot;
  date: string;
  trips: TripSummary[];
}) {
  const label = slot === "morning" ? vi.trips.morning : vi.trips.afternoon;
  const Icon = slot === "morning" ? Sun : Moon;
  const [main, ...extras] = trips;

  // An empty slot is one line, not a dashed box: a day mostly has trips in
  // one slot at most, and the box pushed the other off the screen.
  if (!main) {
    return (
      <div className="bg-card flex items-center gap-2 rounded-2xl border py-1.5 pr-1.5 pl-4">
        <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">{label}</span>
          <span className="text-muted-foreground">
            {" "}
            — {vi.trips.noTripThisSlot}
          </span>
        </span>
        <Button asChild variant="outline" className="h-10 gap-1.5">
          <Link href={`/?date=${date}&slot=${slot}`}>
            <Plus className="size-4" aria-hidden />
            {vi.trips.createShort}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border p-3">
      <h3 className="flex items-center gap-2 px-1 font-semibold">
        <Icon className="text-muted-foreground size-4" aria-hidden />
        {label}
      </h3>

      <div className="mt-2">
        <TripCard trip={main} />
      </div>

      {extras.length > 0 && (
        <div className="mt-3">
          <p className="text-muted-foreground mb-2 px-1 text-xs font-semibold tracking-wide uppercase">
            {vi.trips.extraTrips}
          </p>
          <div className="space-y-2">
            {extras.map((t) => (
              <TripCard key={t.id} trip={t} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TripCard({ trip }: { trip: TripSummary }) {
  const allDelivered =
    trip.stop_count > 0 && trip.delivered_count === trip.stop_count;
  const progress =
    trip.stop_count > 0 ? (trip.delivered_count / trip.stop_count) * 100 : 0;
  const route = routeSummary(trip.stop_names);

  return (
    <Link
      href={`/trips/${trip.id}`}
      className={cn(
        "hover:bg-muted flex items-center gap-3 rounded-xl border p-3 transition-colors",
        // A coloured edge echoes the calendar mark for far trips.
        trip.is_far && "border-l-far border-l-4",
        allDelivered && "bg-tint/60",
      )}
    >
      <span className="min-w-0 flex-1 space-y-2">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">
            {vi.trips.stopCount(trip.stop_count)}
          </span>
          <span className="tnum text-muted-foreground shrink-0 text-xs">
            {vi.trips.straightKm(trip.total_straight_km.toFixed(1))}
          </span>
        </span>

        {route.shown.length > 0 && (
          <span className="text-muted-foreground block text-xs leading-5">
            {route.hidden > 0 ? (
              <>
                <span className="text-foreground font-medium">
                  {route.shown[0]}
                </span>
                {" → … → "}
                <span className="text-foreground font-medium">
                  {route.shown[1]}
                </span>{" "}
                <span className="tnum">
                  {vi.trips.betweenStops(route.hidden)}
                </span>
              </>
            ) : (
              route.shown.join(" → ")
            )}
          </span>
        )}

        <span className="flex items-center gap-2">
          <span
            className="bg-muted h-2 flex-1 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={trip.stop_count}
            aria-valuenow={trip.delivered_count}
            aria-label={vi.trips.deliveredCount(
              trip.delivered_count,
              trip.stop_count,
            )}
          >
            <span
              className="bg-primary block h-full rounded-full"
              style={{ width: `${progress}%` }}
            />
          </span>
          <span className="tnum shrink-0 text-xs font-semibold">
            {allDelivered ? (
              <span className="text-primary dark:text-brand-light inline-flex items-center gap-1">
                <Check className="size-3.5" aria-hidden />
                {vi.trips.allDone}
              </span>
            ) : (
              `${trip.delivered_count}/${trip.stop_count}`
            )}
          </span>
        </span>

        {(trip.is_far || trip.sample_count > 0) && (
          <span className="flex flex-wrap gap-1.5">
            {trip.is_far && (
              <span className="bg-far text-far-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
                <Truck className="size-3" aria-hidden />
                {vi.trips.far}
              </span>
            )}
            {trip.sample_count > 0 && (
              <span className="bg-accent text-accent-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
                <FlaskConical className="size-3" aria-hidden />
                {vi.trips.sampleBadge(trip.sample_count, trip.stop_count)}
              </span>
            )}
          </span>
        )}
      </span>
      <ChevronRight
        className="text-muted-foreground size-4 shrink-0"
        aria-hidden
      />
    </Link>
  );
}
