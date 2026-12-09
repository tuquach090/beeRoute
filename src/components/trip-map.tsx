"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import {
  buildSingleStopLink,
  type TravelMode,
} from "@/lib/google-maps/build-links";
import type { MapContact, MapPoint } from "@/lib/trips/map-points";
import { phoneForClipboard, zaloUrl } from "@/lib/companies/contact-links";
import { copyText } from "@/lib/clipboard";
import { setStopDelivered } from "@/lib/trips/actions";
import { vi } from "@/lib/i18n/vi";

/**
 * OpenStreetMap's own tile server. Free and keyless, but under a usage policy:
 * light use, attribution shown, no bulk downloading. One rider glancing at a
 * trip is exactly the use it allows. It sees which map area is viewed, not
 * the stops themselves — the pins are drawn here, in the browser.
 */
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

/** What a pin's popup needs beyond the stop itself; changes as it is toggled. */
type PinState = { delivered: boolean; busy: boolean; error: string | null };

function pinIconHtml(number: number, delivered: boolean) {
  return `<span class="${
    delivered
      ? "bg-accent text-accent-foreground"
      : "bg-primary text-primary-foreground"
  } tnum flex size-8 items-center justify-center rounded-full border-2 border-white text-sm font-bold shadow-md">${number}</span>`;
}

/**
 * A trip's stops as numbered pins on a map — positions only, no route lines
 * (owner's request, 08/12/2026; CLAUDE.md §4 used to rule a map out). Tapping
 * a pin shows the stop, a button to mark it delivered (09/12/2026) and a link
 * to navigate there in Google Maps, which still does the directions.
 *
 * Marking a stop delivered calls the same setStopDelivered action as the trip
 * page and repaints only that pin and its popup: refreshing the page would
 * rebuild the map and lose the rider's pan and zoom.
 *
 * Leaflet touches `window` as soon as it loads, so it is imported inside the
 * effect and never runs on the server.
 */
export function TripMap({
  points,
  travelMode,
}: {
  points: MapPoint[];
  travelMode: TravelMode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || points.length === 0) return;

    let map: import("leaflet").Map | null = null;
    let cancelled = false;

    void import("leaflet").then((L) => {
      if (cancelled) return;

      map = L.map(container, { zoomControl: true, attributionControl: true });
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(
        map,
      );

      const iconFor = (p: MapPoint, delivered: boolean) =>
        L.divIcon({
          // Empty className drops Leaflet's default white square.
          className: "",
          html: pinIconHtml(p.number, delivered),
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16],
        });

      for (const p of points) {
        const state: PinState = {
          delivered: p.delivered,
          busy: false,
          error: null,
        };

        const marker = L.marker([p.lat, p.lng], {
          icon: iconFor(p, state.delivered),
          title: `${p.number}. ${p.name}`,
          // Later stops on top, so a cluster reads in route order.
          zIndexOffset: p.number,
        }).addTo(map);

        // Re-run each time the popup opens or is updated, so it always shows
        // the pin's current state.
        const repaint = () => {
          marker.setIcon(iconFor(p, state.delivered));
          marker.getPopup()?.update();
        };

        const toggle = async () => {
          if (state.busy) return;
          state.busy = true;
          state.error = null;
          repaint();
          const result = await setStopDelivered(p.id, !state.delivered);
          state.busy = false;
          if (result.ok) state.delivered = !state.delivered;
          else state.error = result.message;
          if (!cancelled) repaint();
        };

        // Wide enough for the two actions side by side; tall stops (many
        // contacts) scroll inside the popup instead of running off screen.
        marker.bindPopup(() => popupFor(p, state, travelMode, toggle), {
          minWidth: 260,
          maxWidth: 300,
          maxHeight: 380,
        });
      }

      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
      if (points.length === 1) map.setView(bounds.getCenter(), 16);
      else map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [points, travelMode]);

  if (points.length === 0) {
    return (
      <p className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">
        {vi.tripMap.empty}
      </p>
    );
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={vi.tripMap.title}
      // Below the app header, sticky search-free, above the tab bar.
      className="bg-muted relative z-0 h-[calc(100dvh-15rem)] min-h-80 w-full overflow-hidden rounded-2xl border"
    />
  );
}

/**
 * Built with DOM calls and textContent, never an HTML string: names and
 * addresses are typed by the rider (or pasted from Maps) and must not be
 * able to inject markup.
 */
function popupFor(
  p: MapPoint,
  state: PinState,
  travelMode: TravelMode,
  onToggle: () => void,
): HTMLElement {
  const root = document.createElement("div");
  root.className = "space-y-1 text-sm";

  const title = document.createElement("p");
  title.className = "font-semibold";
  title.textContent = `${p.number}. ${p.name}`;

  const address = document.createElement("p");
  address.className = "text-xs leading-5";
  address.textContent = p.address;

  const status = document.createElement("p");
  status.className = "text-xs font-medium";
  status.textContent = state.delivered
    ? vi.tripMap.delivered
    : vi.tripMap.pending;

  // The two actions sit side by side, the same size, with a gap between, so
  // a thumb aimed at one cannot land on the other (owner's report,
  // 09/12/2026: a big button stacked right on top of a small link invited
  // mis-taps). Colours are fixed for the light popup: Leaflet draws it white
  // in both themes, so theme tokens like bg-card would go dark inside it.
  const actionBase =
    "flex min-h-11 items-center justify-center rounded-lg px-2 text-center text-sm font-semibold leading-tight";
  const outline = "border border-[#878FA3] bg-white text-ink!";
  const solid = "bg-brand text-white!";

  const link = document.createElement("a");
  link.href = buildSingleStopLink(
    { location: { lat: p.lat, lng: p.lng }, name: p.name, address: p.address },
    travelMode,
  );
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  // `!` beats Leaflet's own `.leaflet-container a` colour.
  link.className = `${actionBase} ${outline} no-underline!`;
  link.textContent = vi.tripMap.navigate;

  const button = document.createElement("button");
  button.type = "button";
  button.disabled = state.busy;
  button.className = `${actionBase} ${
    state.delivered ? outline : solid
  } disabled:opacity-60`;
  button.textContent = state.busy
    ? vi.tripMap.saving
    : state.delivered
      ? vi.tripMap.markPending
      : vi.tripMap.markDelivered;
  button.addEventListener("click", (e) => {
    // Keep the tap from also reaching the map underneath.
    e.stopPropagation();
    onToggle();
  });

  const actions = document.createElement("div");
  actions.className = "grid grid-cols-2 gap-3 pt-2";
  actions.append(link, button);

  const parts: HTMLElement[] = [title, address, status];
  if (p.contacts.length > 0) parts.push(contactsSection(p.contacts));
  parts.push(actions);

  if (state.error) {
    const error = document.createElement("p");
    error.className = "text-destructive text-xs";
    error.textContent = state.error;
    parts.push(error);
  }

  root.append(...parts);
  return root;
}

/**
 * The stop's contacts, each a row: the number calls on tap, with Zalo and
 * copy beside it — the same three actions as the trip page. Ruled off above
 * and below so a tap meant for a contact cannot land on "Giao xong".
 * Fixed light colours, like the rest of the popup.
 */
function contactsSection(contacts: MapContact[]): HTMLElement {
  const section = document.createElement("div");
  section.className = "my-2 space-y-1.5 border-y border-[#DCE3F2] py-2";

  const heading = document.createElement("p");
  heading.className = "text-xs font-semibold";
  heading.textContent = vi.route.contacts;
  section.append(heading);

  const small =
    "flex h-10 shrink-0 items-center justify-center rounded-lg border border-[#878FA3] bg-white px-2.5 text-xs font-semibold text-ink! no-underline!";

  for (const c of contacts) {
    const row = document.createElement("div");
    row.className = "flex items-center gap-1.5";

    const phone = c.phone?.trim() ?? "";
    if (phone) {
      const call = document.createElement("a");
      call.href = `tel:${phoneForClipboard(phone)}`;
      call.className =
        "flex min-h-10 min-w-0 flex-1 flex-col justify-center text-sm font-semibold text-brand! no-underline!";
      const number = document.createElement("span");
      number.className = "tnum";
      number.textContent = phone;
      call.append(number);
      if (c.contact_name) {
        const name = document.createElement("span");
        name.className = "truncate text-xs font-normal text-[#5A6479]";
        name.textContent = c.contact_name;
        call.append(name);
      }
      row.append(call);

      const zalo = zaloUrl(phone);
      if (zalo) {
        const z = document.createElement("a");
        z.href = zalo;
        z.target = "_blank";
        z.rel = "noopener noreferrer";
        z.className = small;
        z.textContent = "Zalo";
        z.setAttribute("aria-label", vi.companyForm.openZaloFor(phone));
        row.append(z);
      }

      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = small;
      copy.textContent = vi.tripMap.copy;
      copy.setAttribute("aria-label", vi.companyForm.copyPhoneFor(phone));
      copy.addEventListener("click", async (e) => {
        e.stopPropagation();
        await copyText(phoneForClipboard(phone));
        copy.textContent = vi.companyForm.copied;
        window.setTimeout(() => {
          copy.textContent = vi.tripMap.copy;
        }, 1500);
      });
      row.append(copy);
    } else {
      const name = document.createElement("span");
      name.className = "min-h-10 py-2 text-sm text-[#5A6479]";
      name.textContent = c.contact_name ?? "";
      row.append(name);
    }

    section.append(row);
  }

  return section;
}
