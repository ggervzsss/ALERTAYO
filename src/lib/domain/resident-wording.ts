import type { DeliveryState, Incident, QueuedSubmission, ResponseState } from "./types";

/**
 * Plain-language status messages shown to residents. Receipt, acknowledgment
 * and assignment are deliberately worded so that none of them promises that
 * help is on the way.
 */
export const RESIDENT_MESSAGES = {
  saved_on_device: "Saved on your device — not yet sent.",
  sending: "Sending to the demo system…",
  failed: "Not sent yet — sending failed. Your report is still saved on this device.",
  received_new: "Received in the demo system — awaiting staff acknowledgment.",
  acknowledged: "Acknowledged by demo staff — no assistance assigned yet.",
  assigned: "Assistance assigned — simulated response.",
  in_progress: "Response in progress — simulated.",
  resolved: "Marked resolved — see the resolution note.",
} as const;

export const RECEIPT_DISCLAIMER =
  "Receipt by the system is not the same as staff acknowledgment, and neither guarantees that assistance is on the way.";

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
