import type { Incident, PublicIncident } from "./types";
import { BARANGAY_CENTROIDS } from "../fixtures/geography";

/** Grid size in degrees (~1.1 km) used to generalize locations on public views. */
export const PUBLIC_GRID_DEG = 0.01;

function snap(v: number): number {
  return Math.floor(v / PUBLIC_GRID_DEG) * PUBLIC_GRID_DEG + PUBLIC_GRID_DEG / 2;
}

/** Short, non-reversible public identifier. */
function publicIdFor(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `pub-${(h >>> 0).toString(36)}`;
}

/**
 * Public views only include verified, non-disputed incidents and strip
 * everything that could identify a person or household: no names, contact,
 * description, landmark text, photo, exact pin, reference number or notes.
 */
export function toPublicIncident(i: Incident): PublicIncident | null {
  if (i.verification !== "verified") return null;
  const base = i.pin ?? BARANGAY_CENTROIDS[i.barangay];
  return {
    publicId: publicIdFor(i.id),
    category: i.category,
    barangay: i.barangay,
    approxArea: { lat: Number(snap(base.lat).toFixed(4)), lng: Number(snap(base.lng).toFixed(4)) },
    status: i.response === "resolved" ? "resolved" : "being_addressed",
    updatedAt: i.updatedAt,
  };
}
