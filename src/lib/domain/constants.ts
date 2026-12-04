import { BARANGAY_LIST } from "./barangays";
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

export const BARANGAYS: { id: BarangayId; name: string }[] = BARANGAY_LIST.map(({ id, name }) => ({ id, name }));

export function barangayName(id: BarangayId | null | undefined): string {
  return BARANGAYS.find((b) => b.id === id)?.name ?? "Unknown area";
}

export const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  flooding: "Flooding",
  blocked_road: "Blocked road",
  damaged_infrastructure: "Damaged infrastructure",
  assistance_request: "Request for assistance",
  other: "Other",
};

export const CATEGORY_HINTS: Record<IncidentCategory, string> = {
  flooding: "Rising water, flooded streets or homes.",
  blocked_road: "Fallen trees, debris, or vehicles blocking a road.",
  damaged_infrastructure: "Damaged bridges, posts, drainage, or public structures.",
  assistance_request: "You or others nearby need help (rescue, transport, supplies).",
  other: "Not on the list? Choose this and describe it in the next step.",
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as IncidentCategory[];

export const DELIVERY_LABELS: Record<DeliveryState, string> = {
  draft: "Draft",
  saved_on_device: "Saved on device",
  sending: "Sending",
  received: "Received",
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
  public: "Guest",
  resident: "Resident",
  barangay: "Barangay operations",
  city: "City operations",
  responder: "Response team",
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

/** Shown wherever people report: ALERTAYO does not replace emergency hotlines. */
export const EMERGENCY_NOTICE = "For life-threatening emergencies, call 911 right away.";

export const HOTLINES: { label: string; number: string; tel: string }[] = [
  { label: "National Emergency Hotline", number: "911", tel: "911" },
  { label: "Philippine Red Cross", number: "143", tel: "143" },
];

/** The "affected areas" choice that covers every barangay. */
export const ALL_AREAS_LABEL = "All barangays";

export const TAGLINE = "Alerto tayo. Aksyon tayo.";

/** Hours after which operational info is flagged as possibly outdated. */
export const STALE_AFTER_HOURS = 12;
