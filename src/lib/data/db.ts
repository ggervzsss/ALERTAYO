/**
 * On-device storage (IndexedDB "alertayo-device"): the outbox of unsent
 * reports, photos waiting to upload, and form drafts. Nothing here is sent
 * anywhere until the outbox delivers it, so operations staff never see an
 * unsent report.
 */
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PendingPhotoUpload, QueuedSubmission, ReportDraft } from "../domain/types";

export interface DeviceDB extends DBSchema {
  outbox: { key: string; value: QueuedSubmission; indexes: { bySubmitter: string } };
  pendingPhotos: { key: string; value: PendingPhotoUpload };
  drafts: { key: string; value: ReportDraft };
}

export const DEFAULT_DEVICE_DB = "alertayo-device";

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
