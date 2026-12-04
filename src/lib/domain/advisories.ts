import { ALL_AREAS_LABEL, barangayName } from "./constants";
import type { Advisory, BarangayId } from "./types";

export interface AdvisoryDraftInput {
  title: string;
  message: string;
  affectedAreas: string[];
  recommendedActions: string[];
  changeSummary?: string;
}

export function validateAdvisoryInput(input: AdvisoryDraftInput, isUpdate: boolean): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.title.trim().length < 5) errors.title = "Enter a title (at least 5 characters).";
  if (input.title.trim().length > 140) errors.title = "Keep the title under 140 characters.";
  if (input.message.trim().length < 10) errors.message = "Enter the advisory message (at least 10 characters).";
  if (input.message.trim().length > 2000) errors.message = "Keep the message under 2000 characters.";
  if (input.affectedAreas.filter((a) => a.trim()).length === 0) errors.affectedAreas = "Choose at least one affected area.";
  if (isUpdate && (input.changeSummary ?? "").trim().length < 5) {
    errors.changeSummary = "Explain what changed (at least 5 characters).";
  }
  return errors;
}

/** Active advisories first (newest first), then superseded ones. */
export function sortAdvisories(list: Advisory[]): Advisory[] {
  return [...list].sort((a, b) => {
    if (a.status !== b.status) return a.status === "active" ? -1 : 1;
    return b.issuedAt.localeCompare(a.issuedAt);
  });
}

/** Whether an advisory names the given barangay, or all of San Pedro. */
export function affectsBarangay(a: Advisory, barangay: BarangayId | null): boolean {
  const name = barangay ? barangayName(barangay) : null;
  return a.affectedAreas.some((area) => area === ALL_AREAS_LABEL || (name !== null && area === name));
}

/**
 * What residents and response teams see: only current advisories (one replaced
 * by an update is outdated and left out), newest first, with those that name
 * the person's barangay or all barangays ahead of the rest.
 */
export function currentAdvisoriesFor(list: Advisory[], barangay: BarangayId | null): Advisory[] {
  return list
    .filter((a) => a.status === "active")
    .sort((a, b) => {
      const ra = affectsBarangay(a, barangay) ? 0 : 1;
      const rb = affectsBarangay(b, barangay) ? 0 : 1;
      return ra - rb || b.issuedAt.localeCompare(a.issuedAt);
    });
}
