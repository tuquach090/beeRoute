"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ExternalLink,
  FlaskConical,
  Info,
  KeyRound,
  Map as MapIcon,
  MapPin,
  MoreHorizontal,
  Navigation,
  NotebookPen,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { PhotoUploader } from "@/components/photo-uploader";
import { ContactRows } from "@/components/contact-rows";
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
import { nextStopIndex } from "@/lib/trips/classify";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";
import type {
  TripDetail,
  TripStopCompany,
  TripStopView,
} from "@/lib/trips/queries";

const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/**
 * A saved trip, reworked 29/12/2026 from the owner-approved mockup for use
 * on the road, one-handed:
 *
 * - a summary on top: stops, km, a delivered-progress bar, Map and Google
 *   Maps; editing and deleting moved behind "⋯" so neither is hit by mistake;
 * - compact stop cards — name, address, a row of chips (contacts, note,
 *   photos, sample) that open sheets from the bottom, and two big buttons,
 *   Dẫn đường and Giao xong; tapping the card opens the rest;
 * - delivered stops folded to one grey line with the time;
 * - a bar fixed above the tabs for the next stop (contacts, Dẫn đường, Giao
 *   xong) that moves on by itself, and the page scrolls to the next stop.
 */
export function TripDetailView({
  trip,
  userId,
}: {
  trip: TripDetail;
  userId: string;
}) {
  const router = useRouter();
  // Delivered marks change here first and on the server after, so the cards,
  // the progress and the bar at the bottom all move the moment it is tapped.
  const [delivered, setDelivered] = useState<Record<string, string | null>>(
    () => Object.fromEntries(trip.stops.map((s) => [s.id, s.delivered_at])),
  );
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();

  const { year, month, day } = parseIsoDate(trip.trip_date);
  const slotLabel =
    trip.slot === "morning" ? vi.trips.morning : vi.trips.afternoon;
  const deliveredFlags = trip.stops.map((s) => Boolean(delivered[s.id]));
  const done = deliveredFlags.filter(Boolean).length;
  const next = nextStopIndex(deliveredFlags);
  const nextStop = next >= 0 ? trip.stops[next] : null;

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
  const stopLink = (stop: TripStopView) =>
    buildSingleStopLink(
      {
        location: { lat: stop.lat, lng: stop.lng },
        name: stop.display_name,
        address: stop.address,
      },
      trip.travel_mode,
    );

  function scrollToStop(id: string) {
    document
      .getElementById(`stop-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // Open on the next stop to deliver, not on the first of the list.
  useEffect(() => {
    const first = nextStopIndex(trip.stops.map((s) => Boolean(s.delivered_at)));
    if (first > 0) scrollToStop(trip.stops[first].id);
    // Once, on arrival; afterwards the rider scrolls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleDelivered(stop: TripStopView) {
    const was = delivered[stop.id];
    const now = was ? null : new Date().toISOString();
    setDelivered((d) => ({ ...d, [stop.id]: now }));
    if (now) {
      // Fold it away and bring the next one up.
      setOpened((o) => {
        const n = new Set(o);
        n.delete(stop.id);
        return n;
      });
      const after = trip.stops.find(
        (s) => s.id !== stop.id && !delivered[s.id],
      );
      if (after) requestAnimationFrame(() => scrollToStop(after.id));
    }
    startTransition(async () => {
      const r = await setStopDelivered(stop.id, Boolean(now));
      if (!r.ok) setDelivered((d) => ({ ...d, [stop.id]: was }));
      else router.refresh();
    });
  }

  function toggleOpen(id: string) {
    setOpened((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    // Room at the bottom for the fixed next-stop bar.
    <div className="space-y-3 pb-40">
      <div className="flex items-center gap-1">
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={vi.common.back}
        >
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
        <TripMenu
          tripId={trip.id}
          onDeleted={() => {
            router.push(`/trips?d=${trip.trip_date}`);
            router.refresh();
          }}
        />
      </div>

      <section className="bg-card space-y-3 rounded-2xl border p-4">
        <p className="flex items-baseline justify-between gap-2">
          <span className="font-bold">
            {vi.trips.stopCount(trip.stops.length)}
          </span>
          <span className="tnum text-muted-foreground text-sm">
            {vi.trips.straightKm(trip.total_straight_km.toFixed(1))}
          </span>
        </p>

        <div className="space-y-1.5">
          <p className="flex items-baseline justify-between gap-2 text-sm">
            <span className="tnum font-semibold">
              {vi.tripDetail.progress(done, trip.stops.length)}
            </span>
            <span className="text-muted-foreground truncate text-xs">
              {nextStop
                ? vi.tripDetail.nextIs(next + 1)
                : vi.tripDetail.allDelivered}
            </span>
          </p>
          <div
            className="bg-muted h-2 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={trip.stops.length}
            aria-valuenow={done}
            aria-label={vi.tripDetail.progress(done, trip.stops.length)}
          >
            <div
              className="bg-primary h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${trip.stops.length ? (done / trip.stops.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Button asChild variant="outline" className="h-12 gap-1.5">
            <Link href={`/trips/${trip.id}/map`}>
              <MapIcon className="size-4" aria-hidden />
              {vi.tripMap.open}
            </Link>
          </Button>
          {links.length === 1 && (
            <Button asChild className="h-12 flex-1 gap-1.5 font-semibold">
              <a href={links[0].url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" aria-hidden />
                {vi.tripDetail.openAllInMaps}
              </a>
            </Button>
          )}
        </div>
        {links.length > 1 && (
          <div className="grid grid-cols-2 gap-2">
            {links.map((leg) => (
              <Button
                key={leg.index}
                asChild
                className="h-12 gap-1.5 font-semibold"
              >
                <a href={leg.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" aria-hidden />
                  {vi.route.openLeg(leg.index)}
                </a>
              </Button>
            ))}
          </div>
        )}
        <p className="text-muted-foreground text-xs leading-5">
          {vi.route.straightLineNote}
        </p>
      </section>

      <p className="text-muted-foreground flex items-center gap-2 px-1 text-sm">
        <MapPin className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 wrap-anywhere">
          <span className="text-foreground font-medium">
            {vi.route.startLabel}
          </span>{" "}
          · {trip.start_label}
        </span>
      </p>

      <ol className="space-y-2">
        {trip.stops.map((stop, i) => {
          const at = delivered[stop.id];
          const time = at ? timeFormat.format(new Date(at)) : null;
          return (
            <li key={stop.id} id={`stop-${stop.id}`} className="scroll-mt-20">
              {time && !opened.has(stop.id) ? (
                <DeliveredRow
                  index={i + 1}
                  stop={stop}
                  time={time}
                  onOpen={() => toggleOpen(stop.id)}
                />
              ) : (
                <StopCard
                  index={i + 1}
                  stop={stop}
                  isNext={i === next}
                  deliveredTime={time}
                  open={opened.has(stop.id)}
                  onToggleOpen={() => toggleOpen(stop.id)}
                  onToggleDelivered={() => toggleDelivered(stop)}
                  mapUrl={stopLink(stop)}
                  userId={userId}
                  tripId={trip.id}
                  onChanged={() => router.refresh()}
                />
              )}
            </li>
          );
        })}
      </ol>

      <p className="text-muted-foreground flex items-center gap-2 px-1 text-sm">
        <MapPin className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 wrap-anywhere">
          {trip.end_label !== null ? (
            <>
              <span className="text-foreground font-medium">
                {vi.route.endLabel}
              </span>{" "}
              · {trip.end_label}
            </>
          ) : (
            vi.tripDetail.endsAtLastStop
          )}
        </span>
      </p>

      <NextStopBar
        index={next}
        stop={nextStop}
        total={trip.stops.length}
        mapUrl={nextStop ? stopLink(nextStop) : null}
        onDeliver={() => nextStop && toggleDelivered(nextStop)}
      />
    </div>
  );
}

/**
 * The next stop's three actions, fixed above the tabs where a left thumb
 * reaches: contacts, Dẫn đường, Giao xong. Moves on by itself as stops are
 * delivered.
 */
function NextStopBar({
  index,
  stop,
  total,
  mapUrl,
  onDeliver,
}: {
  index: number;
  stop: TripStopView | null;
  total: number;
  mapUrl: string | null;
  onDeliver: () => void;
}) {
  return (
    <div
      className="bottom-tabbar bg-card/95 fixed inset-x-0 z-20 border-t px-4 py-2.5 backdrop-blur"
      style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto max-w-md">
        {stop && mapUrl ? (
          <>
            <p className="text-muted-foreground mb-1.5 truncate text-xs">
              {vi.tripDetail.nextLabel}{" "}
              <span className="text-foreground font-semibold">
                {index + 1}. {stop.display_name}
              </span>
            </p>
            <div className="flex gap-2">
              {stop.contacts.length > 0 && (
                <ContactsSheet
                  title={stop.display_name}
                  contacts={stop.contacts}
                >
                  <Button
                    type="button"
                    variant="outline"
                    className="h-action w-14 shrink-0"
                    aria-label={vi.tripDetail.contacts(stop.contacts.length)}
                  >
                    <Phone className="size-5" aria-hidden />
                  </Button>
                </ContactsSheet>
              )}
              <Button
                asChild
                variant="outline"
                className="h-action flex-1 gap-1.5 font-semibold"
              >
                <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation className="size-4" aria-hidden />
                  {vi.tripMap.navigate}
                </a>
              </Button>
              <Button
                type="button"
                className="h-action flex-[1.3] gap-1.5 text-base font-semibold"
                onClick={onDeliver}
              >
                <Check className="size-5" aria-hidden />
                {vi.tripMap.markDelivered}
              </Button>
            </div>
          </>
        ) : (
          <p className="bg-tint text-tint-foreground flex h-action items-center justify-center gap-2 rounded-xl font-semibold">
            <Check className="size-5" aria-hidden />
            {vi.tripDetail.allDeliveredCount(total)}
          </p>
        )}
      </div>
    </div>
  );
}

/** A delivered stop, folded to one line; tapping opens the full card. */
function DeliveredRow({
  index,
  stop,
  time,
  onOpen,
}: {
  index: number;
  stop: TripStopView;
  time: string;
  onOpen: () => void;
}) {
  const details = [
    vi.tripDetail.deliveredAt(time),
    stop.sample_taken ? vi.tripDetail.sampleTaken : null,
    stop.photos.length > 0
      ? vi.tripDetail.photoCount(stop.photos.length)
      : null,
  ].filter(Boolean);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-expanded={false}
      className="bg-muted/60 flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left"
    >
      <span className="bg-accent text-accent-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
        <Check className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {index}. {stop.display_name}
        </span>
        <span className="text-muted-foreground tnum block text-xs">
          {details.join(" · ")}
        </span>
      </span>
      <ChevronDown
        className="text-muted-foreground size-4 shrink-0"
        aria-hidden
      />
    </button>
  );
}

function StopCard({
  index,
  stop,
  isNext,
  deliveredTime,
  open,
  onToggleOpen,
  onToggleDelivered,
  mapUrl,
  userId,
  tripId,
  onChanged,
}: {
  index: number;
  stop: TripStopView;
  isNext: boolean;
  deliveredTime: string | null;
  open: boolean;
  onToggleOpen: () => void;
  onToggleDelivered: () => void;
  mapUrl: string;
  userId: string;
  tripId: string;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  // Mirrored locally so the chip responds instantly; the server is the
  // source of truth on the next refresh.
  const [sample, setSample] = useState(stop.sample_taken);

  function toggleSample() {
    const next = !sample;
    setSample(next);
    startTransition(async () => {
      const r = await setStopSample(stop.id, next);
      if (!r.ok) setSample(!next);
      else onChanged();
    });
  }

  const chip =
    "inline-flex h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold";

  return (
    <div
      className={cn(
        "bg-card overflow-hidden rounded-2xl border",
        // The next stop to deliver stands out: honey ring with an ink edge
        // (honey alone is 1.6:1 on white).
        isNext && "ring-honey border-ink ring-[3px]",
      )}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        className="flex w-full gap-3 p-3 pb-2 text-left"
      >
        <span
          className={cn(
            "tnum flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
            deliveredTime
              ? "bg-accent text-accent-foreground"
              : "bg-primary text-primary-foreground",
          )}
        >
          {deliveredTime ? <Check className="size-4" aria-hidden /> : index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-semibold wrap-anywhere">
              {stop.display_name}
            </span>
            {stop.leg_km !== null && (
              <span className="tnum text-muted-foreground shrink-0 text-xs">
                +{stop.leg_km.toFixed(1)} {vi.common.km}
              </span>
            )}
          </span>
          <span
            className={cn(
              "text-muted-foreground mt-0.5 block text-sm leading-5",
              open ? "wrap-anywhere" : "truncate",
            )}
          >
            {stop.address}
          </span>
          {isNext && (
            <span className="bg-honey text-ink mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold">
              {vi.tripDetail.nextChip}
            </span>
          )}
        </span>
      </button>

      <div className="flex flex-wrap gap-1.5 px-3 pb-3 pl-12">
        {stop.contacts.length > 0 && (
          <ContactsSheet title={stop.display_name} contacts={stop.contacts}>
            <button type="button" className={chip}>
              <Phone className="text-primary size-3.5" aria-hidden />
              <span className="tnum">{stop.contacts.length}</span>
              <span className="sr-only">
                {vi.tripDetail.contacts(stop.contacts.length)}
              </span>
            </button>
          </ContactsSheet>
        )}
        <NoteSheet stop={stop} onChanged={onChanged}>
          <button
            type="button"
            className={cn(chip, stop.note && "bg-tint text-tint-foreground")}
          >
            <NotebookPen className="size-3.5" aria-hidden />
            {vi.tripDetail.noteChip}
            {stop.note && (
              <span className="sr-only">{vi.tripDetail.noteChipFilled}</span>
            )}
          </button>
        </NoteSheet>
        <PhotosSheet
          stop={stop}
          userId={userId}
          tripId={tripId}
          onChanged={onChanged}
        >
          <button
            type="button"
            className={cn(
              chip,
              stop.photos.length > 0 && "bg-tint text-tint-foreground",
            )}
          >
            <Camera className="size-3.5" aria-hidden />
            <span className="tnum">{stop.photos.length}</span>
            <span className="sr-only">{vi.photos.title}</span>
          </button>
        </PhotosSheet>
        <button
          type="button"
          onClick={toggleSample}
          disabled={pending}
          aria-pressed={sample}
          className={cn(
            chip,
            // Ink on honey: white on honey fails 4.5:1.
            sample && "bg-honey text-ink border-honey",
          )}
        >
          <FlaskConical className="size-3.5" aria-hidden />
          {sample ? vi.tripDetail.sampleOn : vi.tripDetail.sampleOff}
        </button>
      </div>

      {open && (
        <div className="space-y-2 px-3 pb-3">
          {!stop.company_id && (
            <p className="bg-muted text-muted-foreground flex gap-1.5 rounded-lg p-2 text-xs leading-5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {vi.tripDetail.companyGone}
            </p>
          )}
          {stop.company && stop.company_id && (
            <CompanyInfoDialog
              companyId={stop.company_id}
              company={stop.company}
              contacts={stop.contacts}
            >
              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full justify-start gap-2"
              >
                <Info className="size-4" aria-hidden />
                {vi.tripDetail.companyInfo}
              </Button>
            </CompanyInfoDialog>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 px-3 pb-3">
        <Button asChild variant="outline" className="h-12 gap-1.5">
          <a href={mapUrl} target="_blank" rel="noopener noreferrer">
            <Navigation className="size-4" aria-hidden />
            {vi.tripMap.navigate}
          </a>
        </Button>
        <Button
          type="button"
          variant={deliveredTime ? "secondary" : "default"}
          className="h-12 gap-1.5 font-semibold"
          onClick={onToggleDelivered}
        >
          <Check className="size-4" aria-hidden />
          {deliveredTime
            ? vi.tripDetail.deliveredShort(deliveredTime)
            : vi.tripMap.markDelivered}
        </Button>
      </div>
    </div>
  );
}

/** Edit and delete, out of the way behind "⋯", in a sheet from the bottom. */
function TripMenu({
  tripId,
  onDeleted,
}: {
  tripId: string;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDelete] = useTransition();

  function onDelete() {
    startDelete(async () => {
      const result = await deleteTrip(tripId);
      if (result.ok) onDeleted();
    });
  }

  return (
    <Sheet onOpenChange={(open) => !open && setConfirming(false)}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={vi.tripDetail.more}
        >
          <MoreHorizontal className="size-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <BottomSheetContent
        title={confirming ? vi.trips.deleteConfirmTitle : vi.tripDetail.more}
        description={confirming ? vi.trips.deleteConfirmBody : undefined}
        closeLabel={confirming ? vi.companyForm.cancel : vi.common.close}
      >
        {confirming ? (
          <Button
            variant="destructive"
            className="h-12 w-full gap-2"
            onClick={onDelete}
            disabled={deleting}
          >
            <Trash2 className="size-4" aria-hidden />
            {vi.trips.delete}
          </Button>
        ) : (
          <div className="space-y-2">
            <Button
              asChild
              variant="outline"
              className="h-12 w-full justify-start gap-2"
            >
              <Link href={`/trips/${tripId}/edit`}>
                <Pencil className="size-4" aria-hidden />
                {vi.tripDetail.edit}
              </Link>
            </Button>
            <Button
              variant="ghost"
              className="text-destructive h-12 w-full justify-start gap-2"
              onClick={() => setConfirming(true)}
            >
              <Trash2 className="size-4" aria-hidden />
              {vi.trips.delete}
            </Button>
          </div>
        )}
      </BottomSheetContent>
    </Sheet>
  );
}

/**
 * The body of every sheet on this page: from the bottom of the screen,
 * within reach of a left thumb, closed by a wide button at the bottom rather
 * than a cross in the corner (owner, 29/12/2026).
 */
function BottomSheetContent({
  title,
  description,
  closeLabel = vi.common.close,
  onClose,
  children,
}: {
  title: string;
  description?: string;
  closeLabel?: string;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  return (
    <SheetContent
      side="bottom"
      showCloseButton={false}
      className="mx-auto max-h-[85dvh] max-w-md gap-0 rounded-t-2xl p-0"
    >
      <SheetHeader className="border-b px-4 py-3">
        <SheetTitle className="text-base font-bold wrap-anywhere">
          {title}
        </SheetTitle>
        <SheetDescription className={cn(!description && "sr-only")}>
          {description ?? title}
        </SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        {children}
      </div>
      <SheetFooter
        className="border-t px-4 py-3"
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        <SheetClose asChild>
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-full"
            onClick={onClose}
          >
            {closeLabel}
          </Button>
        </SheetClose>
      </SheetFooter>
    </SheetContent>
  );
}

/** A stop's contacts in a sheet: names whole, numbers call, Zalo and copy. */
function ContactsSheet({
  title,
  contacts,
  children,
}: {
  title: string;
  contacts: TripStopView["contacts"];
  children: React.ReactNode;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <BottomSheetContent title={title} description={vi.tripMap.contactsHint}>
        <ContactRows contacts={contacts} />
      </BottomSheetContent>
    </Sheet>
  );
}

/**
 * The stop's delivery note. Saved when the sheet closes, if it changed —
 * like the old field that saved on blur. Opens from the top: the keyboard
 * comes up from the bottom and would cover a bottom sheet's text box.
 */
function NoteSheet({
  stop,
  onChanged,
  children,
}: {
  stop: TripStopView;
  onChanged: () => void;
  children: React.ReactNode;
}) {
  const [note, setNote] = useState(stop.note ?? "");
  const [, startTransition] = useTransition();

  function save() {
    if (note.trim() === (stop.note ?? "")) return;
    startTransition(async () => {
      await setStopNote(stop.id, note);
      onChanged();
    });
  }

  return (
    <Sheet
      onOpenChange={(open) => {
        if (open) setNote(stop.note ?? "");
        else save();
      }}
    >
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        side="top"
        showCloseButton={false}
        className="mx-auto max-w-md gap-0 rounded-b-2xl p-0"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <SheetHeader className="border-b px-4 py-3">
          <SheetTitle className="text-base font-bold">
            {vi.tripDetail.stopNote}
          </SheetTitle>
          <SheetDescription className="wrap-anywhere">
            {stop.display_name}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-3">
          <Textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={vi.tripDetail.stopNotePlaceholder}
            autoFocus
          />
        </div>
        <SheetFooter className="border-t px-4 py-3">
          <SheetClose asChild>
            <Button type="button" className="h-12 w-full font-semibold">
              {vi.tripDetail.noteDone}
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** The stop's delivery photos and the camera, in a sheet from the bottom. */
function PhotosSheet({
  stop,
  userId,
  tripId,
  onChanged,
  children,
}: {
  stop: TripStopView;
  userId: string;
  tripId: string;
  onChanged: () => void;
  children: React.ReactNode;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <BottomSheetContent
        title={stop.display_name}
        description={vi.photos.title}
      >
        <PhotoUploader
          userId={userId}
          tripId={tripId}
          stopId={stop.id}
          photos={stop.photos}
          onChanged={onChanged}
        />
      </BottomSheetContent>
    </Sheet>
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
