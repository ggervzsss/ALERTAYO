import type { EvacuationCenter } from "./types";

export const NEARLY_FULL_RATIO = 0.9;

export function availableSpaces(c: Pick<EvacuationCenter, "capacity" | "occupancy">): number {
  return Math.max(0, c.capacity - c.occupancy);
}

export function occupancyRatio(c: Pick<EvacuationCenter, "capacity" | "occupancy">): number {
  if (c.capacity <= 0) return 1;
  return Math.min(1, c.occupancy / c.capacity);
}

export type CapacityLevel = "available" | "nearly_full" | "full";

export function capacityLevel(c: Pick<EvacuationCenter, "capacity" | "occupancy">): CapacityLevel {
  if (availableSpaces(c) === 0) return "full";
  if (occupancyRatio(c) >= NEARLY_FULL_RATIO) return "nearly_full";
  return "available";
}

export interface CenterUpdateInput {
  capacity: number;
  occupancy: number;
  status: EvacuationCenter["status"];
  needs: string[];
  resources: EvacuationCenter["resources"];
  notes: string;
}

export function validateCenterUpdate(input: CenterUpdateInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!Number.isInteger(input.capacity) || input.capacity < 0) errors.capacity = "Capacity must be a whole number, 0 or more.";
  if (!Number.isInteger(input.occupancy) || input.occupancy < 0) errors.occupancy = "Occupancy must be a whole number, 0 or more.";
  if (!errors.capacity && !errors.occupancy && input.occupancy > input.capacity) {
    errors.occupancy = "Occupancy cannot be more than capacity.";
  }
  input.resources.forEach((r, i) => {
    if (!r.name.trim()) errors[`resources.${i}`] = "Each supply needs a name.";
    if (!Number.isFinite(r.quantity) || r.quantity < 0) errors[`resources.${i}`] = "Quantities must be 0 or more.";
  });
  return errors;
}
