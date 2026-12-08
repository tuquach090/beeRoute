"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import {
  buildSingleStopLink,
  type TravelMode,
} from "@/lib/google-maps/build-links";
import type { MapPoint } from "@/lib/trips/map-points";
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

/**
 * A trip's stops as numbered pins on a map — positions only, no route lines
 * (owner's request, 08/12/2026; CLAUDE.md §4 used to rule a map out). Tapping
 * a pin shows the stop and a link to navigate there in Google Maps, which
 * still does the actual directions.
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

      for (const p of points) {
        const icon = L.divIcon({
          // Empty className drops Leaflet's default white square.
          className: "",
          html: `<span class="${
            p.delivered
              ? "bg-accent text-accent-foreground"
              : "bg-primary text-primary-foreground"
          } tnum flex size-8 items-center justify-center rounded-full border-2 border-white text-sm font-bold shadow-md">${p.number}</span>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16],
        });

        L.marker([p.lat, p.lng], {
          icon,
          title: `${p.number}. ${p.name}`,
          // Later stops on top, so a cluster reads in route order.
          zIndexOffset: p.number,
        })
          .addTo(map)
          .bindPopup(() => popupFor(p, travelMode));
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
function popupFor(p: MapPoint, travelMode: TravelMode): HTMLElement {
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
  status.textContent = p.delivered ? vi.tripMap.delivered : vi.tripMap.pending;

  const link = document.createElement("a");
  link.href = buildSingleStopLink(
    { location: { lat: p.lat, lng: p.lng }, name: p.name, address: p.address },
    travelMode,
  );
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = "inline-block pt-1 font-semibold";
  link.textContent = vi.route.openThisStop;

  root.append(title, address, status, link);
  return root;
}
