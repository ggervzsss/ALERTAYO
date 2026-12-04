import { BARANGAY_LIST } from "@/lib/domain/barangays";
import type { BarangayId, GeoPoint } from "@/lib/domain/types";

/**
 * Turns a map pin into a street/landmark description and a barangay, so the
 * person doesn't have to type them. Uses OpenStreetMap's Nominatim service
 * (one request per pin, only when the person sets a pin) under its usage
 * policy; the barangay falls back to the nearest barangay centre when the
 * service is unreachable.
 */

export interface PlaceGuess {
  /** e.g. "Pacita Avenue, Pacita 1". Never includes a house number. */
  label: string | null;
  barangay: BarangayId | null;
  /** False when the point looks to be outside San Pedro. */
  inSanPedro: boolean;
}

/** Rough bounds of San Pedro, Laguna (with a small margin). */
const BOUNDS = { south: 14.315, north: 14.385, west: 121.005, east: 121.08 };

function inBounds(p: GeoPoint): boolean {
  return p.lat >= BOUNDS.south && p.lat <= BOUNDS.north && p.lng >= BOUNDS.west && p.lng <= BOUNDS.east;
}

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^(barangay|brgy\.?)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const BY_NAME = new Map(BARANGAY_LIST.map((b) => [normalize(b.name), b.id]));

function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** The barangay whose centre is closest to the point, if the point is in San Pedro. */
export function nearestBarangay(p: GeoPoint): BarangayId | null {
  if (!inBounds(p)) return null;
  let best: { id: BarangayId; d: number } | null = null;
  for (const b of BARANGAY_LIST) {
    const d = distanceM(p, b);
    if (!best || d < best.d) best = { id: b.id, d };
  }
  return best && best.d < 2500 ? best.id : null;
}

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  footway?: string;
  amenity?: string;
  shop?: string;
  building?: string;
  leisure?: string;
  tourism?: string;
  neighbourhood?: string;
  quarter?: string;
  suburb?: string;
  village?: string;
  hamlet?: string;
  city?: string;
  town?: string;
  municipality?: string;
}

interface NominatimResult {
  name?: string;
  address?: NominatimAddress;
}

function barangayFromAddress(a: NominatimAddress): BarangayId | null {
  for (const v of [a.quarter, a.suburb, a.village, a.neighbourhood, a.hamlet]) {
    if (!v) continue;
    const id = BY_NAME.get(normalize(v));
    if (id) return id;
  }
  return null;
}

function labelFromResult(r: NominatimResult): string | null {
  const a = r.address ?? {};
  const landmark = a.amenity ?? a.shop ?? a.building ?? a.leisure ?? a.tourism ?? r.name;
  const street = a.road ?? a.pedestrian ?? a.footway;
  const area = a.neighbourhood ?? a.quarter ?? a.suburb ?? a.village;
  const parts = [landmark && landmark !== street ? `Near ${landmark}` : null, street, area].filter(
    (x, i, all): x is string => !!x && all.indexOf(x) === i,
  );
  if (parts.length === 0) return null;
  return parts.join(", ").slice(0, 200);
}

export async function reverseGeocode(p: GeoPoint, signal?: AbortSignal): Promise<PlaceGuess> {
  const fallback: PlaceGuess = { label: null, barangay: nearestBarangay(p), inSanPedro: inBounds(p) };
  const url =
    "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en" +
    `&lat=${p.lat.toFixed(6)}&lon=${p.lng.toFixed(6)}`;
  // Older phone browsers lack AbortSignal.any/timeout: combine by hand.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  const forward = () => ctrl.abort();
  signal?.addEventListener("abort", forward);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return fallback;
    const r = (await res.json()) as NominatimResult;
    const a = r.address ?? {};
    const place = normalize(a.city ?? a.town ?? a.municipality ?? "");
    const inSanPedro = place ? place.includes("san pedro") : fallback.inSanPedro;
    return {
      label: labelFromResult(r),
      barangay: inSanPedro ? (barangayFromAddress(a) ?? fallback.barangay) : null,
      inSanPedro,
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    return fallback;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}
