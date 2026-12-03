import { BARANGAYS, CATEGORIES } from "./constants";
import type { Persona, ReportInput } from "./types";

export const LIMITS = {
  descriptionMin: 10,
  descriptionMax: 1000,
  locationMin: 3,
  locationMax: 200,
  assistanceMax: 300,
  aliasMax: 60,
  photoMaxBytes: 5 * 1024 * 1024,
  photoTypes: ["image/jpeg", "image/png", "image/webp"] as readonly string[],
} as const;

export type ReportField =
  | "category"
  | "description"
  | "barangay"
  | "locationText"
  | "pin"
  | "needsAssistance"
  | "assistanceDetails"
  | "photo"
  | "assistedPersonAlias";

export type FieldErrors = Partial<Record<ReportField, string>>;

export const EMPTY_REPORT_INPUT: ReportInput = {
  category: null,
  description: "",
  barangay: null,
  locationText: "",
  pin: null,
  needsAssistance: null,
  assistanceDetails: "",
  photo: null,
};

/** Form steps: which fields each step is responsible for. */
export const REPORT_STEPS: { id: string; title: string; fields: ReportField[] }[] = [
  { id: "category", title: "What happened?", fields: ["category"] },
  {
    id: "details",
    title: "Details and location",
    fields: ["description", "barangay", "locationText", "pin", "photo", "assistedPersonAlias"],
  },
  { id: "assistance", title: "Assistance", fields: ["needsAssistance", "assistanceDetails"] },
  { id: "review", title: "Review and send", fields: [] },
];

export function validatePhotoFile(file: { type: string; size: number }): string | null {
  if (!LIMITS.photoTypes.includes(file.type)) {
    return "Use a JPG, PNG, or WebP image.";
  }
  if (file.size > LIMITS.photoMaxBytes) {
    return `The photo is too large. Choose one under ${LIMITS.photoMaxBytes / (1024 * 1024)} MB.`;
  }
  if (file.size === 0) return "The photo file is empty.";
  return null;
}

export interface ValidateOptions {
  /** Assistance-desk entries are made by staff on behalf of someone. */
  mode: "resident" | "desk";
  /** Barangay personnel may only enter reports for their own barangay. */
  actor?: Persona;
}

/**
 * Validates a report. Returns field errors (empty object when valid).
 * Never mutates or clears the input.
 */
export function validateReportInput(input: ReportInput, opts: ValidateOptions = { mode: "resident" }): FieldErrors {
  const errors: FieldErrors = {};

  if (!input.category || !CATEGORIES.includes(input.category)) {
    errors.category = "Choose what kind of incident this is.";
  }

  const description = input.description.trim();
  if (description.length === 0) {
    errors.description = "Describe what is happening.";
  } else if (description.length < LIMITS.descriptionMin) {
    errors.description = `Add a little more detail (at least ${LIMITS.descriptionMin} characters).`;
  } else if (description.length > LIMITS.descriptionMax) {
    errors.description = `Keep the description under ${LIMITS.descriptionMax} characters.`;
  }

  if (!input.barangay || !BARANGAYS.some((b) => b.id === input.barangay)) {
    errors.barangay = "Choose the demo barangay.";
  } else if (opts.actor?.role === "barangay" && opts.actor.barangay !== input.barangay) {
    errors.barangay = "Barangay personnel can only enter reports for their own demo barangay.";
  }

  const location = input.locationText.trim();
  if (location.length < LIMITS.locationMin) {
    errors.locationText = "Enter a street, landmark, or nearby place.";
  } else if (location.length > LIMITS.locationMax) {
    errors.locationText = `Keep the location under ${LIMITS.locationMax} characters.`;
  }

  if (input.pin) {
    const { lat, lng } = input.pin;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      errors.pin = "The map pin is not a valid location. Remove it or place it again.";
    }
  }

  if (input.photo) {
    const photoError = validatePhotoFile(input.photo);
    if (photoError) errors.photo = photoError;
  }

  if (input.needsAssistance === null) {
    errors.needsAssistance = "Tell us whether assistance is needed.";
  }
  if (input.assistanceDetails.trim().length > LIMITS.assistanceMax) {
    errors.assistanceDetails = `Keep this under ${LIMITS.assistanceMax} characters.`;
  }

  if (opts.mode === "desk") {
    const alias = (input.assistedPersonAlias ?? "").trim();
    if (alias.length === 0) {
      errors.assistedPersonAlias = "Enter initials or an alias for the person being assisted.";
    } else if (alias.length > LIMITS.aliasMax) {
      errors.assistedPersonAlias = `Keep this under ${LIMITS.aliasMax} characters.`;
    }
  }

  return errors;
}

export function errorsForStep(errors: FieldErrors, stepIndex: number): FieldErrors {
  const step = REPORT_STEPS[stepIndex];
  if (!step) return {};
  const out: FieldErrors = {};
  for (const f of step.fields) if (errors[f]) out[f] = errors[f];
  return out;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
