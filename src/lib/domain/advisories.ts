import type { Advisory } from "./types";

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
  if (input.affectedAreas.filter((a) => a.trim()).length === 0) errors.affectedAreas = "Choose at least one affected demo area.";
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

export function advisoryNotice(a: Pick<Advisory, "origin">): string {
  return a.origin === "seeded_sample"
    ? "Sample advisory — not an official warning."
    : "Demo advisory created in this prototype — not an official warning.";
}
