export type MapContact = {
  id: string;
  contact_name: string | null;
  phone: string | null;
};

export type MapPoint = {
  id: string;
  /** The number on the pin: the stop's place in the route, from 1. */
  number: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  delivered: boolean;
  /** Today's contacts from the live company row, as on the trip page. */
  contacts: MapContact[];
};

type StopLike = {
  id: string;
  sort_order: number;
  display_name: string;
  address: string;
  lat: number;
  lng: number;
  delivered_at: string | null;
  contacts?: MapContact[];
};

/**
 * The pins for a trip's map view. Numbered in route order exactly like the
 * list on the trip page, so pin 3 is row 3. A stop whose saved coordinates
 * are unusable is left off the map but still uses up its number — dropping
 * it would shift every later pin out of step with the list.
 */
export function tripMapPoints(stops: StopLike[]): MapPoint[] {
  return [...stops]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s, i) => ({
      id: s.id,
      number: i + 1,
      name: s.display_name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      delivered: s.delivered_at !== null,
      // Nameless, numberless rows say nothing on a pin.
      contacts: (s.contacts ?? []).filter((c) => c.phone || c.contact_name),
    }))
    .filter(
      (p) =>
        Number.isFinite(p.lat) &&
        Number.isFinite(p.lng) &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lng) <= 180,
    );
}
