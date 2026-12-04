/**
 * Domain models shared by the interface and the data layer.
 *
 * The Supabase API functions (supabase/migrations) return JSON in exactly
 * these shapes, and the in-memory MockBackend used by the unit tests does too.
 *
 * All timestamps are ISO-8601 strings in UTC (e.g. "2026-12-03T06:00:00.000Z").
 * They are formatted for display in Asia/Manila time by `src/lib/time.ts`.
 */

export type IsoTimestamp = string;

/** Slug of one of the 27 barangays of San Pedro, Laguna (see constants.ts). */
export type BarangayId = string;

export type Role = "public" | "resident" | "barangay" | "city" | "responder";

/** The signed-in user's profile (or the signed-out visitor, role "public"). */
export interface Persona {
  id: string;
  role: Role;
  name: string;
  /** Position or unit, e.g. "Resident" or "Rescue Team Alpha". */
  title: string;
  /** Home barangay (residents) or covered barangay (barangay staff). */
  barangay: BarangayId | null;
  email?: string | null;
  phone?: string | null;
}

export type IncidentCategory =
  | "flooding"
  | "blocked_road"
  | "damaged_infrastructure"
  | "assistance_request"
  | "other";

/** Where a report is in getting from the device to the server. */
export type DeliveryState =
  | "draft"
  | "saved_on_device"
  | "sending"
  | "received"
  | "failed";

export type VerificationState = "unverified" | "verified" | "disputed";

export type ResponseState =
  | "new"
  | "acknowledged"
  | "assigned"
  | "in_progress"
  | "resolved";

export type Priority = "unassessed" | "routine" | "urgent";

export type ReportSource = "resident_app" | "assistance_desk";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PinnedLocation extends GeoPoint {
  source: "map" | "device";
  /** Reported accuracy in metres for device locations. */
  accuracyM?: number;
}

/** A photograph kept on the device (data URL) until it is sent. */
export interface PhotoAttachment {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

/** The fields a person fills in when reporting an incident. */
export interface ReportInput {
  category: IncidentCategory | null;
  description: string;
  barangay: BarangayId | null;
  locationText: string;
  pin: PinnedLocation | null;
  needsAssistance: boolean | null;
  assistanceDetails: string;
  photo: PhotoAttachment | null;
  /** Assistance desk only: an alias or initials for the person being helped. */
  assistedPersonAlias?: string;
}

export type IncidentPhoto =
  | { status: "none" }
  | { status: "received"; name: string; type: string; size: number; path: string }
  | { status: "pending_upload"; name: string };

export interface Assignment {
  id: string;
  responderId: string;
  responderName: string;
  assignedById: string;
  assignedByName: string;
  assignedAt: IsoTimestamp;
  /** Staff-only instructions for the responder. Never shown to residents. */
  instructions: string | null;
  endedAt: IsoTimestamp | null;
  endReason: "reassigned" | "resolved" | null;
}

/** An incident as stored on the server (after successful receipt). */
export interface Incident {
  id: string;
  referenceNo: string;
  /** Client-generated ID used for idempotent submission. */
  clientSubmissionId: string;
  /** The resident who owns the report. Null for assistance-desk entries. */
  ownerId: string | null;
  source: ReportSource;
  /** Persona who entered the report (resident or desk staff). */
  enteredById: string;
  enteredByName: string;
  assistedPersonAlias: string | null;
  /** Staff and assigned teams only: the reporting resident's contact. */
  reporter?: { name: string; phone: string | null } | null;

  category: IncidentCategory;
  description: string;
  barangay: BarangayId;
  locationText: string;
  pin: PinnedLocation | null;
  needsAssistance: boolean;
  assistanceDetails: string;
  photo: IncidentPhoto;

  verification: VerificationState;
  response: ResponseState;
  priority: Priority;
  assignments: Assignment[];

  /** When the person created the report on their device. */
  reportedAt: IsoTimestamp;
  /** When the server received it. */
  receivedAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type IncidentEventType =
  | "received"
  | "photo_received"
  | "acknowledged"
  | "verification_changed"
  | "priority_changed"
  | "assigned"
  | "progress"
  | "note"
  | "resolved";

export type EventVisibility = "resident" | "internal";

/** Append-only activity record. Never edited or deleted after creation. */
export interface IncidentEvent {
  id: string;
  incidentId: string;
  at: IsoTimestamp;
  actorId: string;
  actorName: string;
  actorRole: Role;
  type: IncidentEventType;
  note: string | null;
  visibility: EventVisibility;
  data: Record<string, string>;
}

export type AdvisoryLevel = "information" | "caution" | "warning" | "urgent";

export interface Advisory {
  id: string;
  title: string;
  message: string;
  level: AdvisoryLevel;
  affectedAreas: string[];
  sourceLabel: string;
  recommendedActions: string[];
  issuedAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
  status: "active" | "superseded";
  /** If this advisory is an update/replacement, the advisory it replaces. */
  supersedesId: string | null;
  supersededById: string | null;
  /** Required for updates: what changed compared to the replaced advisory. */
  changeSummary: string | null;
  createdById: string | null;
  createdByName: string;
}

export type CenterStatus = "open" | "full" | "standby" | "closed";

export type ResourceLevel = "adequate" | "low" | "out";

export interface ResourceItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  level: ResourceLevel;
}

export interface EvacuationCenter {
  id: string;
  name: string;
  barangay: BarangayId;
  addressLabel: string;
  location: GeoPoint;
  capacity: number;
  occupancy: number;
  status: CenterStatus;
  resources: ResourceItem[];
  needs: string[];
  notes: string;
  updatedAt: IsoTimestamp;
  updatedById: string | null;
  updatedByName: string;
}

/** A report waiting on this device. Never visible to operations personnel. */
export interface QueuedSubmission {
  clientId: string;
  /** Resident who owns the report (null for assistance-desk entries). */
  ownerId: string | null;
  /** Account that entered it; only that account can send it later. */
  submittedById: string;
  source: ReportSource;
  input: ReportInput;
  delivery: Extract<DeliveryState, "saved_on_device" | "sending" | "failed">;
  attempts: number;
  lastAttemptAt: IsoTimestamp | null;
  lastError: string | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

/** A photo that could not be sent with its (already received) report. */
export interface PendingPhotoUpload {
  clientId: string;
  incidentId: string;
  ownerId: string | null;
  submittedById: string;
  photo: PhotoAttachment;
  attempts: number;
  lastError: string | null;
  updatedAt: IsoTimestamp;
}

/** A form in progress, autosaved on the device. */
export interface ReportDraft {
  ownerKey: string;
  step: number;
  input: ReportInput;
  updatedAt: IsoTimestamp;
}

/** Generalized incident information that is safe for public views. */
export interface PublicIncident {
  publicId: string;
  category: IncidentCategory;
  barangay: BarangayId;
  /** Centre of a ~1 km grid cell, never the reported point. */
  approxArea: GeoPoint;
  status: "being_addressed" | "resolved";
  updatedAt: IsoTimestamp;
}

