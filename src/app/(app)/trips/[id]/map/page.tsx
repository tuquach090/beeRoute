import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TripMap } from "@/components/trip-map";
import { getTrip } from "@/lib/trips/queries";
import { tripMapPoints } from "@/lib/trips/map-points";
import { parseIsoDate } from "@/lib/dates/vn-date";
import { vi } from "@/lib/i18n/vi";

export const metadata: Metadata = { title: vi.tripMap.title };

export default async function TripMapPage({
  params,
}: PageProps<"/trips/[id]/map">) {
  const { id } = await params;
  const trip = await getTrip(id);
  if (!trip) notFound();

  const points = tripMapPoints(trip.stops);
  const { year, month, day } = parseIsoDate(trip.trip_date);
  const slot = trip.slot === "morning" ? vi.trips.morning : vi.trips.afternoon;

  return (
    <div className="space-y-3 pb-24">
      <div className="flex items-center gap-1">
        <Button asChild variant="ghost" size="icon" aria-label={vi.common.back}>
          <Link href={`/trips/${trip.id}`}>
            <ChevronLeft className="size-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold tracking-tight">
            {vi.tripMap.title}
          </h1>
          <p className="text-muted-foreground tnum text-sm">
            {day}/{month}/{year} · {slot} · {vi.trips.stopCount(points.length)}
          </p>
        </div>
      </div>

      <TripMap points={points} travelMode={trip.travel_mode} />

      <ul className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <li className="flex items-center gap-1.5">
          <span
            className="bg-primary size-3 rounded-full border border-white shadow"
            aria-hidden
          />
          {vi.tripMap.pending}
        </li>
        <li className="flex items-center gap-1.5">
          <span
            className="bg-accent size-3 rounded-full border border-white shadow"
            aria-hidden
          />
          {vi.tripMap.delivered}
        </li>
        <li>{vi.tripMap.note}</li>
      </ul>
    </div>
  );
}
