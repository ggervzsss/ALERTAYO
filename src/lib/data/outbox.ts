/**
 * DeviceStore — on-device persistence (IndexedDB "alertayo-device").
 *
 * Every report is first saved to the outbox, then delivered with the same
 * `deliver()` function whether the connection is available now or comes back
 * later. Entries leave the outbox only after the server confirms receipt.
 * Because submission is idempotent by client ID, retries never create
 * duplicate reports or duplicate receipt events.
 */
import type { IDBPDatabase } from "idb";
import { errorMessage } from "../domain/errors";
import type {
  Incident,
  Persona,
  PendingPhotoUpload,
  QueuedSubmission,
  ReportDraft,
  ReportInput,
  ReportSource,
} from "../domain/types";
import { newClientSubmissionId } from "../ids";
import { nowIso } from "../time";
import type { AlertayoBackend } from "./backend";
import { emitChange } from "./change-bus";
import { openDeviceDB, type DeviceDB } from "./db";
import { ALWAYS_ONLINE, type NetworkConditionsProvider } from "./network";

export type DeliveryOutcome =
  | { status: "received"; incident: Incident; alreadyReceived: boolean; photoPending: boolean }
  | { status: "failed"; error: string }
  | { status: "waiting_for_connection" }
  | { status: "skipped"; reason: string };

export interface FlushSummary {
  attempted: number;
  received: number;
  failed: number;
  waiting: number;
}

export interface DeviceStoreOptions {
  dbName?: string;
  network?: NetworkConditionsProvider;
  now?: () => string;
  /**
   * Returns the account that may send entries saved by `submittedById`, or
   * null when that account is not the one signed in on this device.
   */
  resolveActor: (submittedById: string) => Persona | null;
}

export class DeviceStore {
  private dbPromise: Promise<IDBPDatabase<DeviceDB>> | null = null;
  private readonly inFlight = new Set<string>();
  private readonly network: NetworkConditionsProvider;
  private readonly now: () => string;

  constructor(
    private readonly backend: AlertayoBackend,
    private readonly opts: DeviceStoreOptions,
  ) {
    this.network = opts.network ?? ALWAYS_ONLINE;
    this.now = opts.now ?? nowIso;
  }

  private db(): Promise<IDBPDatabase<DeviceDB>> {
    if (!this.dbPromise) this.dbPromise = openDeviceDB(this.opts.dbName);
    return this.dbPromise;
  }

  // ---- Drafts -----------------------------------------------------------

  async getDraft(ownerKey: string): Promise<ReportDraft | null> {
    return (await (await this.db()).get("drafts", ownerKey)) ?? null;
  }

  async saveDraft(ownerKey: string, step: number, input: ReportInput): Promise<void> {
    await (await this.db()).put("drafts", { ownerKey, step, input, updatedAt: this.now() });
  }

  async clearDraft(ownerKey: string): Promise<void> {
    await (await this.db()).delete("drafts", ownerKey);
    emitChange("drafts");
  }

  // ---- Outbox -------------------------------------------------------------

  /** Saves a report on the device. Does not send it. */
  async enqueue(params: {
    submittedById: string;
    ownerId: string | null;
    source: ReportSource;
    input: ReportInput;
    clientId?: string;
  }): Promise<QueuedSubmission> {
    const now = this.now();
    const entry: QueuedSubmission = {
      clientId: params.clientId ?? newClientSubmissionId(),
      ownerId: params.ownerId,
      submittedById: params.submittedById,
      source: params.source,
      input: params.input,
      delivery: "saved_on_device",
      attempts: 0,
      lastAttemptAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    };
    const db = await this.db();
    const tx = db.transaction("outbox", "readwrite");
    // Never overwrite an existing entry with the same client ID.
    if (!(await tx.store.get(entry.clientId))) await tx.store.add(entry);
    await tx.done;
    emitChange("outbox");
    return (await db.get("outbox", entry.clientId)) ?? entry;
  }

  async listOutbox(filter?: { submittedById?: string }): Promise<QueuedSubmission[]> {
    const db = await this.db();
    const all = filter?.submittedById
      ? await db.getAllFromIndex("outbox", "bySubmitter", filter.submittedById)
      : await db.getAll("outbox");
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getQueued(clientId: string): Promise<QueuedSubmission | null> {
    return (await (await this.db()).get("outbox", clientId)) ?? null;
  }

  async discard(clientId: string): Promise<void> {
    await (await this.db()).delete("outbox", clientId);
    emitChange("outbox");
  }

  private async patch(clientId: string, changes: Partial<QueuedSubmission>): Promise<QueuedSubmission | null> {
    const db = await this.db();
    const tx = db.transaction("outbox", "readwrite");
    const cur = await tx.store.get(clientId);
    if (!cur) {
      await tx.done;
      return null;
    }
    const next = { ...cur, ...changes, updatedAt: this.now() };
    await tx.store.put(next);
    await tx.done;
    emitChange("outbox");
    return next;
  }

  /**
   * Attempts to deliver one queued report to the server.
   * The entry is removed only after the backend confirms receipt.
   */
  async deliver(clientId: string): Promise<DeliveryOutcome> {
    if (this.inFlight.has(clientId)) return { status: "skipped", reason: "Already sending." };
    const entry = await this.getQueued(clientId);
    if (!entry) return { status: "skipped", reason: "Not in the outbox." };
    if (!this.network().online) return { status: "waiting_for_connection" };

    const actor = this.opts.resolveActor(entry.submittedById);
    if (!actor) return { status: "skipped", reason: "Saved by another account on this device." };

    this.inFlight.add(clientId);
    try {
      await this.patch(clientId, {
        delivery: "sending",
        attempts: entry.attempts + 1,
        lastAttemptAt: this.now(),
      });
      const result = await this.backend.submitReport(actor, {
        clientId: entry.clientId,
        source: entry.source,
        ownerId: entry.ownerId,
        reportedAt: entry.createdAt,
        input: entry.input,
      });
      const photoPending = result.incident.photo.status === "pending_upload" && entry.input.photo !== null;
      const db = await this.db();
      const tx = db.transaction(["outbox", "pendingPhotos"], "readwrite");
      if (photoPending && entry.input.photo) {
        const pending: PendingPhotoUpload = {
          clientId: entry.clientId,
          incidentId: result.incident.id,
          ownerId: entry.ownerId,
          submittedById: entry.submittedById,
          photo: entry.input.photo,
          attempts: 0,
          lastError: "The photo could not be sent with the report.",
          updatedAt: this.now(),
        };
        await tx.objectStore("pendingPhotos").put(pending);
      }
      await tx.objectStore("outbox").delete(clientId);
      await tx.done;
      emitChange("outbox");
      return { status: "received", incident: result.incident, alreadyReceived: result.alreadyReceived, photoPending };
    } catch (err) {
      const message = errorMessage(err);
      await this.patch(clientId, { delivery: "failed", lastError: message });
      return { status: "failed", error: message };
    } finally {
      this.inFlight.delete(clientId);
    }
  }

  /** Sends every report waiting on this device (optionally for one account). */
  async flush(filter?: { submittedById?: string }): Promise<FlushSummary> {
    const pending = await this.listOutbox(filter);
    const summary: FlushSummary = { attempted: 0, received: 0, failed: 0, waiting: 0 };
    for (const entry of pending.sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      const outcome = await this.deliver(entry.clientId);
      if (outcome.status === "skipped") continue;
      if (outcome.status === "waiting_for_connection") {
        summary.waiting++;
        continue;
      }
      summary.attempted++;
      if (outcome.status === "received") summary.received++;
      else summary.failed++;
    }
    return summary;
  }

  // ---- Photos that failed separately ------------------------------------

  async listPendingPhotos(filter?: { submittedById?: string }): Promise<PendingPhotoUpload[]> {
    const all = await (await this.db()).getAll("pendingPhotos");
    return filter?.submittedById ? all.filter((p) => p.submittedById === filter.submittedById) : all;
  }

  async retryPhoto(clientId: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const db = await this.db();
    const pending = await db.get("pendingPhotos", clientId);
    if (!pending) return { ok: true };
    if (!this.network().online) return { ok: false, error: "You're offline. The photo stays saved on this device." };
    const actor = this.opts.resolveActor(pending.submittedById);
    if (!actor) return { ok: false, error: "Sign in with the account that took this photo to send it." };
    try {
      await this.backend.uploadPhoto(actor, clientId, pending.photo);
      await db.delete("pendingPhotos", clientId);
      emitChange("outbox");
      return { ok: true };
    } catch (err) {
      const error = errorMessage(err);
      await db.put("pendingPhotos", { ...pending, attempts: pending.attempts + 1, lastError: error, updatedAt: this.now() });
      emitChange("outbox");
      return { ok: false, error };
    }
  }

  async discardPhoto(clientId: string): Promise<void> {
    await (await this.db()).delete("pendingPhotos", clientId);
    emitChange("outbox");
  }

  // ---- Reset --------------------------------------------------------------

  async clearAll(): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(["outbox", "pendingPhotos", "drafts"], "readwrite");
    await Promise.all([
      tx.objectStore("outbox").clear(),
      tx.objectStore("pendingPhotos").clear(),
      tx.objectStore("drafts").clear(),
    ]);
    await tx.done;
    emitChange("outbox");
  }
}
