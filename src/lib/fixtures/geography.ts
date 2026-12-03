import type { BarangayId, GeoPoint, HazardArea } from "../domain/types";

/**
 * Fictional demonstration geography. Coordinates sit near San Pedro, Laguna
 * only so the map has a familiar base layer; NONE of these points or shapes
 * represent real facilities, boundaries, hazards or conditions.
 */
export const MAP_CENTER: GeoPoint = { lat: 14.3555, lng: 121.0475 };
export const MAP_ZOOM = 14;

export const BARANGAY_CENTROIDS: Record<BarangayId, GeoPoint> = {
  "demo-a": { lat: 14.3605, lng: 121.0405 },
  "demo-b": { lat: 14.3505, lng: 121.0545 },
};

/** Deliberately geometric shapes so they are not mistaken for a real hazard map. */
export const HAZARD_AREAS: HazardArea[] = [
  {
    id: "hz-1",
    name: "Illustrative flood-prone zone 1",
    kind: "flood_prone",
    description:
      "Illustrative shape for the demo only. Not a hazard assessment and not validated for navigation or emergency decisions.",
    polygon: [
      { lat: 14.3625, lng: 121.0445 },
      { lat: 14.3625, lng: 121.0505 },
      { lat: 14.3575, lng: 121.0505 },
      { lat: 14.3575, lng: 121.0445 },
    ],
  },
  {
    id: "hz-2",
    name: "Illustrative flood-prone zone 2",
    kind: "flood_prone",
    description:
      "Illustrative shape for the demo only. Not a hazard assessment and not validated for navigation or emergency decisions.",
    polygon: [
      { lat: 14.3495, lng: 121.0565 },
      { lat: 14.3495, lng: 121.0625 },
      { lat: 14.3455, lng: 121.0625 },
      { lat: 14.3455, lng: 121.0565 },
    ],
  },
];
