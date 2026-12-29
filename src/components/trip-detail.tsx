"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronUp,
  ExternalLink,
  Info,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PhotoUploader } from "@/components/photo-uploader";
import { ContactRows } from "@/components/contact-rows";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  deleteTrip,
  setStopDelivered,
  setStopNote,
  setStopSample,
} from "@/lib/trips/actions";
import {
  buildGoogleMapsLinks,
  buildSingleStopLink,
  type StopLabel,
} from "@/lib/google-maps/build-links";
import { parseIsoDate } from "@/lib/dates/vn-date";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";
import type {
  TripDetail,
  TripStopCompany,
  TripStopView,
} from "@/lib/trips/queries";

export function TripDetailView({
  trip,
  userId,
}: {
  trip: TripDetail;
  userId: string;
}) {
  const router = useRouter();
  const [deleting, startDelete] = useTransition();

  const { year, month, day } = parseIsoDate(trip.trip_date);
  const slotLabel =
    trip.slot === "morning" ? vi.trips.morning : vi.trips.afternoon;

  // The snapshot holds the coordinates, so the Maps links still work months on.
  const labels = new Map<string, StopLabel>(
    trip.stops.map((s) => [s.id, { name: s.display_name, address: s.address }]),
  );
  const links = buildGoogleMapsLinks(
    {
      orderedStops: trip.stops.map((s) => ({
        id: s.id,
        label: s.display_name,
        location: { lat: s.lat, lng: s.lng },
      })),
    },
    { lat: trip.start_lat, lng: trip.start_lng },
    // Trips saved before the end point was dropped still have one; newer ones
    // finish at the last delivery.
    trip.end_lat !== null && trip.end_lng !== null
      ? { lat: trip.end_lat, lng: trip.end_lng }
      : null,
    trip.travel_mode,
    labels,
  );

  function onDelete() {
    startDelete(async () => {
      const result = await deleteTrip(trip.id);
      if (!result.ok) return;
      router.push(`/trips?d=${trip.trip_date}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-center gap-1">
        <Button asChild variant="ghost" size="icon" aria-label={vi.common.back}>
          <Link href={`/trips?d=${trip.trip_date}`}>
            <ChevronLeft className="size-5" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="tnum text-xl font-bold tracking-tight">
            {day}/{month}/{year}
          </h1>
          <p className="text-muted-foreground text-sm">
            {slotLabel} ·{" "}
            {trip.slot_position === 0 ? vi.trips.mainTrip : vi.trips.extraTrips}
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href={`/trips/${trip.id}/map`}>
            <MapIcon className="size-3.5" aria-hidden />
            {vi.tripMap.open}
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link href={`/trips/${trip.id}/edit`}>
            <Pencil className="size-3.5" aria-hidden />
            {vi.tripDetail.edit}
          </Link>
        </Button>
      </div>

      <ol>
        <Endpoint label={vi.route.startLabel} value={trip.start_label} />
        {trip.stops.map((stop, i) => (
          <StopRow
            key={stop.id}
            index={i + 1}
            stop={stop}
            last={trip.end_label === null && i === trip.stops.length - 1}
            userId={userId}
            tripId={trip.id}
            mapUrl={buildSingleStopLink(
              {
                location: { lat: stop.lat, lng: stop.lng },
                name: stop.display_name,
                address: stop.address,
              },
              trip.travel_mode,
            )}
            onChanged={() => router.refresh()}
          />
        ))}
        {trip.end_label !== null && (
          <Endpoint label={vi.route.endLabel} value={trip.end_label} last />
        )}
      </ol>

      <div className="bg-card rounded-2xl border p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-muted-foreground text-sm">
            {vi.route.totalDistance}
          </span>
          <span className="tnum text-xl font-bold">
            {trip.total_straight_km.toFixed(1)} {vi.common.km}
          </span>
        </div>
        <p className="text-muted-foreground mt-2 text-xs leading-5">
          {vi.route.straightLineNote}
        </p>

        <div className="mt-4 space-y-2">
          {links.map((leg) => (
            <Button
              key={leg.index}
              asChild
              className="h-action w-full gap-2 text-base font-semibold"
            >
              <a href={leg.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-5" aria-hidden />
                {links.length === 1
                  ? vi.route.openInMaps
                  : vi.route.openLeg(leg.index)}
              </a>
            </Button>
          ))}
        </div>
      </div>

      <Dialog>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            className="text-destructive h-12 w-full gap-2"
          >
            <Trash2 className="size-4" aria-hidden />
            {vi.trips.delete}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-left">
              {vi.trips.deleteConfirmTitle}
            </DialogTitle>
            <DialogDescription className="text-left">
              {vi.trips.deleteConfirmBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row gap-3">
            <DialogClose asChild>
              <Button variant="outline" className="h-12 flex-1">
                {vi.companyForm.cancel}
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              className="h-12 flex-1"
              onClick={onDelete}
              disabled={deleting}
            >
              {vi.trips.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Endpoint({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <li className="relative flex gap-3 pb-4">
      {!last && (
        <span
          className="bg-border absolute top-9 bottom-0 left-4 w-px"
          aria-hidden
        />
      )}
      <span className="bg-muted text-muted-foreground relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full">
        <MapPin className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <span className="font-medium">{label}</span>
        <p className="text-muted-foreground mt-0.5 text-sm leading-5 wrap-anywhere">
          {value}
        </p>
      </div>
    </li>
  );
}

function StopRow({
  index,
  stop,
  userId,
  tripId,
  mapUrl,
  last,
  onChanged,
}: {
  index: number;
  stop: TripStopView;
  userId: string;
  tripId: string;
  mapUrl: string;
  /** True for the final row, so it does not trail a connector into nothing. */
  last?: boolean;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  // Mirrored locally so the switch and the tick respond instantly; the server
  // is the source of truth on the next refresh.
  const [sample, setSample] = useState(stop.sample_taken);
  const [delivered, setDelivered] = useState(Boolean(stop.delivered_at));
  const [note, setNote] = useState(stop.note ?? "");

  function toggleSample(next: boolean) {
    setSample(next);
    startTransition(async () => {
      const r = await setStopSample(stop.id, next);
      if (!r.ok) setSample(!next);
      else onChanged();
    });
  }

  function toggleDelivered() {
    const next = !delivered;
    setDelivered(next);
    startTransition(async () => {
      const r = await setStopDelivered(stop.id, next);
      if (!r.ok) setDelivered(!next);
      else onChanged();
    });
  }

  function saveNote() {
    if (note.trim() === (stop.note ?? "")) return;
    startTransition(async () => {
      await setStopNote(stop.id, note);
      onChanged();
    });
  }

  const deliveredTime = stop.delivered_at
    ? new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Ho_Chi_Minh",
      }).format(new Date(stop.delivered_at))
    : null;

  return (
    <li className="relative flex gap-3 pb-4">
      {!last && (
        <span
          className="bg-border absolute top-9 bottom-0 left-4 w-px"
          aria-hidden
        />
      )}
      <span
        className={cn(
          "tnum relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
          delivered
            ? "bg-accent text-accent-foreground"
            : "bg-primary text-primary-foreground",
        )}
      >
        {delivered ? <Check className="size-4" aria-hidden /> : index}
      </span>

      <div className="bg-card min-w-0 flex-1 space-y-3 rounded-xl border p-3">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            {stop.company && stop.company_id ? (
              <CompanyInfoDialog
                companyId={stop.company_id}
                company={stop.company}
                contacts={stop.contacts}
              >
                <button
                  type="button"
                  className="text-primary inline-flex min-h-8 items-center gap-1.5 text-left font-medium underline-offset-4 hover:underline"
                >
                  {stop.display_name}
                  <Info className="size-3.5 shrink-0" aria-hidden />
                </button>
              </CompanyInfoDialog>
            ) : (
              <span className="font-medium">{stop.display_name}</span>
            )}
            {stop.leg_km !== null && (
              <span className="tnum text-muted-foreground shrink-0 text-sm">
                +{stop.leg_km.toFixed(1)} {vi.common.km}
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-0.5 text-sm leading-5 wrap-anywhere">
            {stop.address}
          </p>
        </div>

        {!stop.company_id && (
          <p className="bg-muted text-muted-foreground flex gap-1.5 rounded-lg p-2 text-xs leading-5">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {vi.tripDetail.companyGone}
          </p>
        )}

        {stop.contacts.length > 0 && (
          <StopContactsSheet
            title={stop.display_name}
            contacts={stop.contacts}
          />
        )}

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={mapUrl} target="_blank" rel="noopener noreferrer">
              <Navigation className="size-3.5" aria-hidden />
              {vi.route.openThisStop}
            </a>
          </Button>
          {stop.company_id && (
            <Button asChild variant="ghost" size="sm" className="gap-1.5">
              <Link href={`/companies/${stop.company_id}/edit`}>
                <Pencil className="size-3.5" aria-hidden />
                {vi.tripDetail.editCompany}
              </Link>
            </Button>
          )}
        </div>

        <Button
          type="button"
          variant={delivered ? "secondary" : "default"}
          className="h-12 w-full gap-2 font-semibold"
          onClick={toggleDelivered}
          disabled={pending}
        >
          <Check className="size-4" aria-hidden />
          {deliveredTime
            ? vi.tripDetail.deliveredAt(deliveredTime)
            : vi.tripDetail.markDelivered}
        </Button>

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
          <Switch
            checked={sample}
            onCheckedChange={toggleSample}
            disabled={pending}
          />
          <span>
            <span className="block text-sm font-semibold">
              {vi.tripDetail.sample}
            </span>
            <span className="text-muted-foreground mt-0.5 block text-xs leading-5">
              {vi.tripDetail.sampleHint}
            </span>
          </span>
        </label>

        <div className="space-y-1.5">
          <p className="text-sm font-semibold">{vi.tripDetail.stopNote}</p>
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={saveNote}
            placeholder={vi.tripDetail.stopNotePlaceholder}
          />
        </div>

        <PhotoUploader
          userId={userId}
          tripId={tripId}
          stopId={stop.id}
          photos={stop.photos}
          onChanged={onChanged}
        />
      </div>
    </li>
  );
}

/**
 * Everything the rider needs at the gate, behind the stop's name: today's
 * company record, not the snapshot the trip was saved with.
 */
function CompanyInfoDialog({
  companyId,
  company,
  contacts,
  children,
}: {
  companyId: string;
  company: TripStopCompany;
  contacts: TripStopView["contacts"];
  children: React.ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-left">
            {company.display_name}
          </DialogTitle>
          <DialogDescription className="text-left wrap-anywhere">
            {company.address}
          </DialogDescription>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <KeyRound className="size-4" aria-hidden />
            {vi.companyForm.gatePhoto}
          </h3>
          {company.gate_photo_url ? (
            <a
              href={company.gate_photo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              {/* Signed URL: expires within the hour, so no next/image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={company.gate_photo_url}
                alt={vi.companyForm.gatePhoto}
                className="bg-muted max-h-80 w-full rounded-xl border object-contain"
              />
              <span className="text-muted-foreground mt-1 block text-xs">
                {vi.tripDetail.gatePhotoOpen}
              </span>
            </a>
          ) : (
            <p className="text-muted-foreground text-sm">
              {vi.companyForm.gatePhotoEmpty}
            </p>
          )}
        </section>

        {contacts.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">{vi.route.contacts}</h3>
            <ContactRows contacts={contacts} />
          </section>
        )}

        {company.note && (
          <section className="space-y-1">
            <h3 className="text-sm font-semibold">{vi.route.note}</h3>
            <p className="text-sm leading-6 whitespace-pre-line wrap-anywhere">
              {company.note}
            </p>
          </section>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button asChild variant="outline" className="h-12 w-full gap-2">
            <Link href={`/companies/${companyId}/edit`}>
              <Pencil className="size-4" aria-hidden />
              {vi.tripDetail.editCompany}
            </Link>
          </Button>
          <DialogClose asChild>
            <Button variant="ghost" className="h-11 w-full">
              {vi.common.close}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A stop's contacts behind one button, in a sheet from the bottom of the
 * screen (owner, 29/12/2026): on a ten-stop trip the numbers listed inline
 * pushed the "delivered" buttons a screen apart, and folding them open in
 * place left them at the top of the stop — out of reach of a left thumb on
 * a phone held in one hand. The sheet sits low, and closes with a wide
 * button at the bottom instead of the corner cross.
 */
function StopContactsSheet({
  title,
  contacts,
}: {
  title: string;
  contacts: TripStopView["contacts"];
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-start gap-2 font-semibold"
        >
          <Phone className="text-primary size-4 shrink-0" aria-hidden />
          <span className="flex-1 text-left">
            {vi.tripDetail.contacts(contacts.length)}
          </span>
          <ChevronUp
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden
          />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[85dvh] max-w-md gap-0 rounded-t-2xl p-0"
      >
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle className="text-base font-bold wrap-anywhere">
            {title}
          </SheetTitle>
          <SheetDescription>{vi.tripMap.contactsHint}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2">
          <ContactRows contacts={contacts} />
        </div>
        <SheetFooter
          className="border-t px-4 py-3"
          style={{
            paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <SheetClose asChild>
            <Button type="button" variant="secondary" className="h-12 w-full">
              {vi.common.close}
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
