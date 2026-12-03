import { manilaDateKey } from "../time";
import { activeAssignment } from "./permissions";
import type { BarangayId, Incident, IncidentCategory, Priority, ResponseState, VerificationState } from "./types";

export interface IncidentFilters {
  search?: string;
  barangay?: BarangayId | "all";
  category?: IncidentCategory | "all";
  verification?: VerificationState | "all";
  priority?: Priority | "all";
  response?: ResponseState | "all" | "open" | "active_assignment";
  /** Inclusive Manila-calendar dates, "YYYY-MM-DD". Applied to receivedAt. */
  dateFrom?: string;
  dateTo?: string;
  responderId?: string;
  sort?: "updated_desc" | "received_desc" | "urgent_first";
}

export function filterIncidents(incidents: Incident[], f: IncidentFilters): Incident[] {
  const q = (f.search ?? "").trim().toLowerCase();
  const out = incidents.filter((i) => {
    if (f.barangay && f.barangay !== "all" && i.barangay !== f.barangay) return false;
    if (f.category && f.category !== "all" && i.category !== f.category) return false;
    if (f.verification && f.verification !== "all" && i.verification !== f.verification) return false;
    if (f.priority && f.priority !== "all" && i.priority !== f.priority) return false;
    if (f.response && f.response !== "all") {
      if (f.response === "open") {
        if (i.response === "resolved") return false;
      } else if (f.response === "active_assignment") {
        if (i.response !== "assigned" && i.response !== "in_progress") return false;
      } else if (i.response !== f.response) return false;
    }
    if (f.responderId && activeAssignment(i)?.responderId !== f.responderId) return false;
    const day = manilaDateKey(i.receivedAt);
    if (f.dateFrom && day < f.dateFrom) return false;
    if (f.dateTo && day > f.dateTo) return false;
    if (q) {
      const hay = `${i.referenceNo} ${i.description} ${i.locationText} ${i.assistedPersonAlias ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return sortIncidents(out, f.sort ?? "updated_desc");
}

export function sortIncidents(list: Incident[], sort: NonNullable<IncidentFilters["sort"]>): Incident[] {
  const copy = [...list];
  const byUpdated = (a: Incident, b: Incident) => b.updatedAt.localeCompare(a.updatedAt);
  if (sort === "received_desc") return copy.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  if (sort === "urgent_first") {
    return copy.sort((a, b) => {
      const rank = (i: Incident) => (i.response === "resolved" ? 2 : i.priority === "urgent" ? 0 : 1);
      return rank(a) - rank(b) || byUpdated(a, b);
    });
  }
  return copy.sort(byUpdated);
}

export interface IncidentSummary {
  newReports: number;
  urgentUnresolved: number;
  assigned: number;
  resolved: number;
  unverified: number;
  total: number;
}

export function summarizeIncidents(list: Incident[]): IncidentSummary {
  return {
    newReports: list.filter((i) => i.response === "new").length,
    urgentUnresolved: list.filter((i) => i.priority === "urgent" && i.response !== "resolved").length,
    assigned: list.filter((i) => i.response === "assigned" || i.response === "in_progress").length,
    resolved: list.filter((i) => i.response === "resolved").length,
    unverified: list.filter((i) => i.verification === "unverified" && i.response !== "resolved").length,
    total: list.length,
  };
}
