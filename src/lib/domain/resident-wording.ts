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
  received_new: "Received — waiting for your barangay to review it.",
  acknowledged: "Reviewed by operations — no response team assigned yet.",
  assigned: "A response team has been assigned.",
  in_progress: "The response team is working on it.",
  resolved: "Marked resolved — see the resolution note.",
} as const;

export const RECEIPT_DISCLAIMER =
  "Receiving your report does not mean help is already on the way. Watch this page for updates, and call 911 if anyone is in immediate danger.";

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
