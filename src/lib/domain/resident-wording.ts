import type { DeliveryState, Incident, QueuedSubmission, ResponseState } from "./types";

/**
 * Plain-language status messages shown to residents. Receipt, acknowledgment
 * and assignment are deliberately worded so that none of them promises that
 * help is on the way.
 */
export const RESIDENT_MESSAGES = {
  saved_on_device: "Saved on your phone — not yet sent.",
  sending: "Sending…",
  failed: "Not sent yet — sending failed. Your report is still saved on this device.",
  received_new: "Received. Your barangay will review it.",
  acknowledged: "Reviewed. No response team assigned yet.",
  assigned: "A response team has been assigned.",
  in_progress: "The response team is working on it.",
  resolved: "Resolved. See the note under Updates.",
} as const;

export const RECEIPT_DISCLAIMER =
  "This doesn’t mean help is on the way yet. Call 911 if anyone is in immediate danger.";

export function residentMessageForResponse(response: ResponseState): string {
  switch (response) {
    case "new":
      return RESIDENT_MESSAGES.received_new;
    case "acknowledged":
      return RESIDENT_MESSAGES.acknowledged;
    case "assigned":
      return RESIDENT_MESSAGES.assigned;
    case "in_progress":
      return RESIDENT_MESSAGES.in_progress;
    case "resolved":
      return RESIDENT_MESSAGES.resolved;
  }
}

export function residentMessageForDelivery(
  delivery: Exclude<DeliveryState, "received" | "draft">,
): string {
  return RESIDENT_MESSAGES[delivery];
}

export function residentMessage(item: Incident | QueuedSubmission): string {
  if ("delivery" in item) return residentMessageForDelivery(item.delivery);
  return residentMessageForResponse(item.response);
}

/** The steps a resident sees their report move through. */
export const RESIDENT_STEPS = ["Received", "Reviewed", "Team assigned", "Resolved"] as const;

/** Short status for a resident's report, and how far along the steps it is (1–4). */
export function residentStatus(response: ResponseState): { label: string; step: number } {
  switch (response) {
    case "new":
      return { label: "Waiting for review", step: 1 };
    case "acknowledged":
      return { label: "Reviewed", step: 2 };
    case "assigned":
      return { label: "Team assigned", step: 3 };
    case "in_progress":
      return { label: "Team responding", step: 3 };
    case "resolved":
      return { label: "Resolved", step: 4 };
  }
}
