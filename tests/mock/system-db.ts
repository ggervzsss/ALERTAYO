/** IndexedDB stand-in for the server database, used only by the in-memory test backend. */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Advisory, EvacuationCenter, Incident, IncidentEvent } from "@/lib/domain/types";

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

export const DEFAULT_SYSTEM_DB = "alertayo-test-system";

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

