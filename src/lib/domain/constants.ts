import type {
  AdvisoryLevel,
  BarangayId,
  CenterStatus,
  DeliveryState,
  IncidentCategory,
  Priority,
  ResponseState,
  Role,
  VerificationState,
} from "./types";

export const BARANGAYS: { id: BarangayId; name: string }[] = [
  { id: "demo-a", name: "Demo Barangay A" },
  { id: "demo-b", name: "Demo Barangay B" },
];

export function barangayName(id: BarangayId | null | undefined): string {
  return BARANGAYS.find((b) => b.id === id)?.name ?? "Unknown area";
}

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  flooding: "Flooding",
  blocked_road: "Blocked road",
  damaged_infrastructure: "Damaged infrastructure",
  assistance_request: "Request for assistance",
};

export const CATEGORY_HINTS: Record<IncidentCategory, string> = {
  flooding: "Rising water, flooded streets or homes.",
  blocked_road: "Fallen trees, debris, or vehicles blocking a road.",
  damaged_infrastructure: "Damaged bridges, posts, drainage, or public structures.",
  assistance_request: "You or others nearby need help (rescue, transport, supplies).",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as IncidentCategory[];

export const DELIVERY_LABELS: Record<DeliveryState, string> = {
  draft: "Draft",
  saved_on_device: "Saved on device",
  sending: "Sending",
  received: "Received in demo system",
  failed: "Not sent — failed",
};

export const VERIFICATION_LABELS: Record<VerificationState, string> = {
  unverified: "Unverified",
  verified: "Verified",
  disputed: "Disputed",
};

export const RESPONSE_LABELS: Record<ResponseState, string> = {
  new: "New",
  acknowledged: "Acknowledged",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  unassessed: "Not yet assessed",
  routine: "Routine",
  urgent: "Urgent",
};

export const ROLE_LABELS: Record<Role, string> = {
  public: "Public visitor",
  resident: "Resident",
  barangay: "Barangay personnel",
  city: "City personnel",
  responder: "Responder",
};

export const ADVISORY_LEVEL_LABELS: Record<AdvisoryLevel, string> = {
  information: "Information",
  caution: "Caution",
  warning: "Warning",
  urgent: "Urgent",
};

export const CENTER_STATUS_LABELS: Record<CenterStatus, string> = {
  open: "Open",
  full: "Full",
  standby: "On standby",
  closed: "Closed",
};

export const PROTOTYPE_NOTICE =
  "Prototype only. All alerts, incidents, and response actions are simulated. Do not use for real emergencies.";

export const TAGLINE = "Alerto tayo. Aksyon tayo.";

/** Hours after which operational info is flagged as possibly outdated. */
export const STALE_AFTER_HOURS = 12;
