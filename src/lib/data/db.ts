/**
 * IndexedDB schemas.
 *
 * Two separate databases make the boundary explicit:
 *
 *  - "alertayo-demo-system": stands in for the future server database
 *    (PostgreSQL/Supabase). Only the mock backend reads and writes it.
 *  - "alertayo-device": genuine on-device storage — the outbox of unsent
 *    reports, photos waiting to upload, and form drafts. The backend never
 *    reads it, so operations personnel can never see an unsent report.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  Advisory,
  EvacuationCenter,
  Incident,
  IncidentEvent,
  PendingPhotoUpload,
  QueuedSubmission,
  ReportDraft,
} from "../domain/types";

export interface SystemMeta {
  key: string;
  value: unknown;
}

export interface SystemDB extends DBSchema {
  incidents: {
    key: string;
    value: Incident;
    indexes: { byClientSubmissionId: string; byOwner: string; byBarangay: string };
  };
  events: { key: string; value: IncidentEvent; indexes: { byIncident: string } };
  advisories: { key: string; value: Advisory };
  centers: { key: string; value: EvacuationCenter };
  meta: { key: string; value: SystemMeta };
}

export interface DeviceDB extends DBSchema {
  outbox: { key: string; value: QueuedSubmission; indexes: { bySubmitter: string } };
  pendingPhotos: { key: string; value: PendingPhotoUpload };
  drafts: { key: string; value: ReportDraft };
}

export const DEFAULT_SYSTEM_DB = "alertayo-demo-system";
export const DEFAULT_DEVICE_DB = "alertayo-device";

export function openSystemDB(name = DEFAULT_SYSTEM_DB): Promise<IDBPDatabase<SystemDB>> {
  return openDB<SystemDB>(name, 1, {
    upgrade(db) {
      const incidents = db.createObjectStore("incidents", { keyPath: "id" });
      incidents.createIndex("byClientSubmissionId", "clientSubmissionId", { unique: true });
      incidents.createIndex("byOwner", "ownerId");
      incidents.createIndex("byBarangay", "barangay");
      const events = db.createObjectStore("events", { keyPath: "id" });
      events.createIndex("byIncident", "incidentId");
      db.createObjectStore("advisories", { keyPath: "id" });
      db.createObjectStore("centers", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "key" });
    },
  });
}

export function openDeviceDB(name = DEFAULT_DEVICE_DB): Promise<IDBPDatabase<DeviceDB>> {
  return openDB<DeviceDB>(name, 1, {
    upgrade(db) {
      const outbox = db.createObjectStore("outbox", { keyPath: "clientId" });
      outbox.createIndex("bySubmitter", "submittedById");
      db.createObjectStore("pendingPhotos", { keyPath: "clientId" });
      db.createObjectStore("drafts", { keyPath: "ownerKey" });
    },
  });
}
