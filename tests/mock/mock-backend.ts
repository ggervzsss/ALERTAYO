/**
 * MockBackend — a stand-in for a real server, persisted in this browser's
 * IndexedDB ("alertayo-demo-system"). Nothing here leaves the device.
 *
 * It applies the same permission and workflow rules a real backend would,
 * simulates latency, offline conditions and failures, and makes report
 * submission idempotent by client-generated ID.
 */
import type { IDBPDatabase } from "idb";
import { sortAdvisories, validateAdvisoryInput } from "@/lib/domain/advisories";
import { validateCenterUpdate, type CenterUpdateInput } from "@/lib/domain/centers";
import { ROLE_LABELS } from "@/lib/domain/constants";
import {
  NetworkError,
  NotFoundError,
  PermissionError,
  ValidationError,
} from "@/lib/domain/errors";
import { filterIncidents, type IncidentFilters } from "@/lib/domain/incident-query";
import {
  canManageAdvisories,
  canManageCenters,
  canSeeInternal,
  canViewIncident,
  filterVisibleIncidents,
  isStaff,
} from "@/lib/domain/permissions";
import { toPublicIncident } from "@/lib/domain/public-view";
import type {
  Advisory,
  EvacuationCenter,
  Incident,
  IncidentEvent,
  Persona,
  PhotoAttachment,
  PublicIncident,
} from "@/lib/domain/types";
import { validateReportInput, hasErrors } from "@/lib/domain/validation";
import { applyIncidentAction, type IncidentAction } from "@/lib/domain/workflow";
import { buildSeed, SAMPLE_SOURCE_LABEL, SEED_VERSION } from "./seed-data";
import { getPersona } from "./personas";
import { formatReferenceNo, newId } from "@/lib/ids";
import { nowIso } from "@/lib/time";
import type {
  AdvisoryInput,
  AdvisoryUpdateInput,
  AlertayoBackend,
  IncidentDetail,
  SubmissionEnvelope,
  SubmitResult,
} from "@/lib/data/backend";
import { emitChange } from "@/lib/data/change-bus";
import { openSystemDB, type SystemDB } from "./system-db";
import { ALWAYS_ONLINE, type NetworkConditionsProvider } from "@/lib/data/network";

export interface MockBackendOptions {
  dbName?: string;
  network?: NetworkConditionsProvider;
  /** Simulated latency for submissions, in ms. */
  submitLatencyMs?: number;
  /** Simulated latency for other calls, in ms. */
  latencyMs?: number;
  /** Injected clock, for tests. */
  now?: () => string;
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

/** Hide staff identities and staff-only details from residents. */
function residentIncidentView(i: Incident): Incident {
  return {
    ...i,
    assignments: i.assignments.map((a) => ({
      ...a,
      instructions: null,
      assignedById: "",
      assignedByName: "Demo staff",
    })),
  };
}

function residentEventView(e: IncidentEvent, actor: Persona): IncidentEvent {
  const own = e.actorId === actor.id;
  return {
    ...e,
    actorId: own ? e.actorId : "",
    actorName: own ? "You" : `${ROLE_LABELS[e.actorRole]} (demo)`,
    data: e.type === "assigned" ? {} : e.data,
  };
}

export class MockBackend implements AlertayoBackend {
  private dbPromise: Promise<IDBPDatabase<SystemDB>> | null = null;
  private readonly network: NetworkConditionsProvider;
  private readonly submitLatency: number;
  private readonly latency: number;
  private readonly now: () => string;

  constructor(private readonly opts: MockBackendOptions = {}) {
    this.network = opts.network ?? ALWAYS_ONLINE;
    this.submitLatency = opts.submitLatencyMs ?? 0;
    this.latency = opts.latencyMs ?? 0;
    this.now = opts.now ?? nowIso;
  }

  private db(): Promise<IDBPDatabase<SystemDB>> {
    if (!this.dbPromise) this.dbPromise = openSystemDB(this.opts.dbName);
    return this.dbPromise;
  }

  // ---- Seeding --------------------------------------------------------

  /** Seeds demo data once. Safe to call repeatedly and from several tabs. */
  async ensureSeeded(): Promise<boolean> {
    const db = await this.db();
    const tx = db.transaction(["incidents", "events", "advisories", "centers", "meta"], "readwrite");
    const existing = await tx.objectStore("meta").get("seed");
    if (existing) {
      await tx.done;
      return false;
    }
    const seed = buildSeed(new Date(this.now()).getTime());
    await Promise.all([
      ...seed.advisories.map((a) => tx.objectStore("advisories").put(a)),
      ...seed.centers.map((c) => tx.objectStore("centers").put(c)),
      ...seed.incidents.map((i) => tx.objectStore("incidents").put(i)),
      ...seed.events.map((e) => tx.objectStore("events").put(e)),
      tx.objectStore("meta").put({ key: "nextReferenceNo", value: seed.nextReferenceNo }),
      tx.objectStore("meta").put({ key: "seed", value: { version: SEED_VERSION, seededAt: this.now() } }),
    ]);
    await tx.done;
    return true;
  }

  /** Clears every demo-system record and seeds again. */
  async resetDemoData(): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(["incidents", "events", "advisories", "centers", "meta"], "readwrite");
    await Promise.all([
      tx.objectStore("incidents").clear(),
      tx.objectStore("events").clear(),
      tx.objectStore("advisories").clear(),
      tx.objectStore("centers").clear(),
      tx.objectStore("meta").clear(),
    ]);
    await tx.done;
    await this.ensureSeeded();
  }

  async seedInfo(): Promise<{ version: number; seededAt: string } | null> {
    const db = await this.db();
    const meta = await db.get("meta", "seed");
    return (meta?.value as { version: number; seededAt: string }) ?? null;
  }

  // ---- Helpers ----------------------------------------------------------

  private requireOnline(): void {
    if (!this.network().online) {
      throw new NetworkError("No connection to the demo system. Try again when you are back online.");
    }
  }

  private async eventsFor(incidentId: string): Promise<IncidentEvent[]> {
    const db = await this.db();
    const events = await db.getAllFromIndex("events", "byIncident", incidentId);
    return events.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  }

  private viewFor(actor: Persona, incident: Incident, events: IncidentEvent[]): IncidentDetail {
    if (canSeeInternal(actor, incident)) return { incident, events };
    return {
      incident: residentIncidentView(incident),
      events: events.filter((e) => e.visibility === "resident").map((e) => residentEventView(e, actor)),
    };
  }

  // ---- Public information --------------------------------------------

  async listAdvisories(): Promise<Advisory[]> {
    await sleep(this.latency);
    const db = await this.db();
    return sortAdvisories(await db.getAll("advisories"));
  }

  async getAdvisory(id: string): Promise<Advisory | null> {
    const db = await this.db();
    return (await db.get("advisories", id)) ?? null;
  }

  async listCenters(): Promise<EvacuationCenter[]> {
    await sleep(this.latency);
    const db = await this.db();
    return (await db.getAll("centers")).sort((a, b) => a.name.localeCompare(b.name));
  }

  async listPublicIncidents(): Promise<PublicIncident[]> {
    const db = await this.db();
    const all = await db.getAll("incidents");
    return all.map(toPublicIncident).filter((p): p is PublicIncident => p !== null);
  }

  // ---- Reports ----------------------------------------------------------

  async submitReport(actor: Persona, s: SubmissionEnvelope): Promise<SubmitResult> {
    await sleep(this.submitLatency);
    this.requireOnline();
    const { failureMode } = this.network();
    if (failureMode === "fail_before_receipt") {
      throw new NetworkError("Simulated failure: the demo system did not receive the report.");
    }

    // Permission: residents submit their own reports; staff use the assistance desk.
    if (actor.role === "resident") {
      if (s.source !== "resident_app" || s.ownerId !== actor.id) throw new PermissionError();
    } else if (isStaff(actor)) {
      if (s.source !== "assistance_desk" || s.ownerId !== null) throw new PermissionError();
    } else {
      throw new PermissionError("This demo role cannot submit reports.");
    }

    const fieldErrors = validateReportInput(s.input, {
      mode: s.source === "assistance_desk" ? "desk" : "resident",
      actor,
    });
    if (hasErrors(fieldErrors)) throw new ValidationError(fieldErrors as Record<string, string>);

    const now = this.now();
    const db = await this.db();
    const tx = db.transaction(["incidents", "events", "meta"], "readwrite");
    const existing = await tx.objectStore("incidents").index("byClientSubmissionId").get(s.clientId);
    if (existing) {
      await tx.done;
      // Retrying a submission that was already received: return the original
      // incident without creating another incident or another receipt event.
      return { incident: existing, alreadyReceived: true };
    }

    const counter = ((await tx.objectStore("meta").get("nextReferenceNo"))?.value as number) ?? 1;
    const id = newId("inc");
    const input = s.input;
    const photoFails = failureMode === "photo_upload_fails";
    const incident: Incident = {
      id,
      referenceNo: formatReferenceNo(counter),
      clientSubmissionId: s.clientId,
      ownerId: s.ownerId,
      source: s.source,
      enteredById: actor.id,
      enteredByName: actor.name,
      assistedPersonAlias: s.source === "assistance_desk" ? (input.assistedPersonAlias ?? "").trim() : null,
      category: input.category!,
      description: input.description.trim(),
      barangay: input.barangay!,
      locationText: input.locationText.trim(),
      pin: input.pin,
      needsAssistance: input.needsAssistance === true,
      assistanceDetails: input.needsAssistance ? input.assistanceDetails.trim() : "",
      photo: input.photo
        ? photoFails
          ? { status: "pending_upload", name: input.photo.name }
          : { status: "received", name: input.photo.name, type: input.photo.type, size: input.photo.size, path: `${s.clientId}/photo.jpg` }
        : { status: "none" },
      verification: "unverified",
      response: "new",
      priority: "unassessed",
      assignments: [],
      reportedAt: s.reportedAt,
      receivedAt: now,
      updatedAt: now,
    };
    const received: IncidentEvent = {
      id: newId("ev"),
      incidentId: id,
      at: now,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      type: "received",
      note: null,
      visibility: "resident",
      data: s.source === "assistance_desk" ? { source: "assistance_desk" } : {},
    };
    await Promise.all([
      tx.objectStore("incidents").add(incident),
      tx.objectStore("events").add(received),
      tx.objectStore("meta").put({ key: "nextReferenceNo", value: counter + 1 }),
    ]);
    await tx.done;
    emitChange("incidents");

    if (failureMode === "fail_after_receipt") {
      throw new NetworkError(
        "Simulated failure: the connection dropped before the demo system could confirm receipt.",
      );
    }
    return { incident, alreadyReceived: false };
  }

  async uploadPhoto(actor: Persona, clientId: string, photo: PhotoAttachment): Promise<Incident> {
    await sleep(this.submitLatency);
    this.requireOnline();
    if (this.network().failureMode === "photo_upload_fails") {
      throw new NetworkError("Simulated failure: the photo could not be uploaded.");
    }
    const db = await this.db();
    const tx = db.transaction(["incidents", "events"], "readwrite");
    const incident = await tx.objectStore("incidents").index("byClientSubmissionId").get(clientId);
    if (!incident) {
      await tx.done;
      throw new NotFoundError("The report for this photo has not been received yet.");
    }
    if (incident.enteredById !== actor.id) {
      await tx.done;
      throw new PermissionError();
    }
    if (incident.photo.status === "received") {
      await tx.done;
      return incident; // idempotent
    }
    const now = this.now();
    const updated: Incident = { ...incident, photo: { status: "received", name: photo.name, type: photo.type, size: photo.size, path: `${clientId}/photo.jpg` }, updatedAt: now };
    await Promise.all([
      tx.objectStore("incidents").put(updated),
      tx.objectStore("events").add({
        id: newId("ev"),
        incidentId: incident.id,
        at: now,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        type: "photo_received",
        note: null,
        visibility: "resident",
        data: {},
      }),
    ]);
    await tx.done;
    emitChange("incidents");
    return updated;
  }

  async listIncidents(actor: Persona, filters: IncidentFilters = {}): Promise<Incident[]> {
    await sleep(this.latency);
    const db = await this.db();
    const all =
      actor.role === "resident"
        ? await db.getAllFromIndex("incidents", "byOwner", actor.id)
        : await db.getAll("incidents");
    const visible = filterVisibleIncidents(actor, all);
    const filtered = filterIncidents(visible, filters);
    return actor.role === "resident" ? filtered.map(residentIncidentView) : filtered;
  }

  async getIncident(actor: Persona, id: string): Promise<IncidentDetail> {
    await sleep(this.latency);
    const db = await this.db();
    const incident = await db.get("incidents", id);
    if (!incident || !canViewIncident(actor, incident)) {
      // Do not reveal whether an incident the actor cannot see exists.
      throw new NotFoundError("This report was not found, or your demo role cannot view it.");
    }
    return this.viewFor(actor, incident, await this.eventsFor(id));
  }

  async findIncidentByClientId(actor: Persona, clientId: string): Promise<Incident | null> {
    const db = await this.db();
    const incident = await db.getFromIndex("incidents", "byClientSubmissionId", clientId);
    if (!incident || !canViewIncident(actor, incident)) return null;
    return canSeeInternal(actor, incident) ? incident : residentIncidentView(incident);
  }

  async performAction(actor: Persona, incidentId: string, action: IncidentAction): Promise<IncidentDetail> {
    await sleep(this.latency);
    this.requireOnline();
    if (action.type === "assign") {
      // Never trust a client-supplied persona object for the responder.
      const responder = getPersona(action.responder?.id);
      if (!responder) throw new ValidationError({ responder: "Select a responder." }, "Select a responder to assign.");
      action = { ...action, responder };
    }
    const db = await this.db();
    const tx = db.transaction(["incidents", "events"], "readwrite");
    const incident = await tx.objectStore("incidents").get(incidentId);
    if (!incident || !canViewIncident(actor, incident)) {
      await tx.done;
      throw new NotFoundError("This report was not found, or your demo role cannot view it.");
    }
    let result;
    try {
      result = applyIncidentAction(incident, action, { actor, now: this.now(), newId: () => newId("ev") });
    } catch (err) {
      tx.abort();
      await tx.done.catch(() => undefined);
      throw err;
    }
    await Promise.all([
      tx.objectStore("incidents").put(result.incident),
      ...result.events.map((e) => tx.objectStore("events").add(e)),
    ]);
    await tx.done;
    emitChange("incidents");
    if (!canViewIncident(actor, result.incident)) {
      // e.g. a responder who just resolved — they can no longer see it as "assigned".
      return { incident: result.incident, events: await this.eventsFor(incidentId) };
    }
    return this.viewFor(actor, result.incident, await this.eventsFor(incidentId));
  }

  // ---- Advisories ---------------------------------------------------------

  async publishAdvisory(actor: Persona, input: AdvisoryInput): Promise<Advisory> {
    await sleep(this.latency);
    this.requireOnline();
    if (!canManageAdvisories(actor)) throw new PermissionError("Only city personnel can publish demo advisories.");
    const errors = validateAdvisoryInput(input, false);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    const now = this.now();
    const advisory: Advisory = {
      id: newId("adv"),
      title: input.title.trim(),
      message: input.message.trim(),
      level: input.level,
      affectedAreas: input.affectedAreas,
      recommendedActions: input.recommendedActions.map((a) => a.trim()).filter(Boolean),
      sourceLabel: SAMPLE_SOURCE_LABEL.replace("(sample", "(demo-created"),
      issuedAt: now,
      updatedAt: now,
      status: "active",
      supersedesId: null,
      supersededById: null,
      changeSummary: null,
      createdById: actor.id,
      createdByName: actor.name,
    };
    const db = await this.db();
    await db.add("advisories", advisory);
    emitChange("advisories");
    return advisory;
  }

  /**
   * Published wording is never edited. A correction is a new advisory that
   * references (and supersedes) the original.
   */
  async issueAdvisoryUpdate(actor: Persona, originalId: string, input: AdvisoryUpdateInput): Promise<Advisory> {
    await sleep(this.latency);
    this.requireOnline();
    if (!canManageAdvisories(actor)) throw new PermissionError("Only city personnel can update demo advisories.");
    const errors = validateAdvisoryInput(input, true);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    const db = await this.db();
    const tx = db.transaction("advisories", "readwrite");
    const original = await tx.store.get(originalId);
    if (!original) {
      await tx.done;
      throw new NotFoundError("Advisory not found.");
    }
    if (original.status !== "active") {
      await tx.done;
      throw new ValidationError({}, "This advisory has already been replaced. Update the newest version instead.");
    }
    const now = this.now();
    const update: Advisory = {
      id: newId("adv"),
      title: input.title.trim(),
      message: input.message.trim(),
      level: input.level,
      affectedAreas: input.affectedAreas,
      recommendedActions: input.recommendedActions.map((a) => a.trim()).filter(Boolean),
      sourceLabel: SAMPLE_SOURCE_LABEL.replace("(sample", "(demo-created"),
      issuedAt: now,
      updatedAt: now,
      status: "active",
      supersedesId: original.id,
      supersededById: null,
      changeSummary: input.changeSummary.trim(),
      createdById: actor.id,
      createdByName: actor.name,
    };
    // Only status metadata of the original changes; its wording is preserved.
    await Promise.all([
      tx.store.add(update),
      tx.store.put({ ...original, status: "superseded", supersededById: update.id, updatedAt: now }),
    ]);
    await tx.done;
    emitChange("advisories");
    return update;
  }

  // ---- Centers ------------------------------------------------------------

  async updateCenter(actor: Persona, id: string, input: CenterUpdateInput): Promise<EvacuationCenter> {
    await sleep(this.latency);
    this.requireOnline();
    if (!canManageCenters(actor)) throw new PermissionError("Only city personnel can update center information.");
    const errors = validateCenterUpdate(input);
    if (Object.keys(errors).length) throw new ValidationError(errors);
    const db = await this.db();
    const current = await db.get("centers", id);
    if (!current) throw new NotFoundError("Center not found.");
    const updated: EvacuationCenter = {
      ...current,
      capacity: input.capacity,
      occupancy: input.occupancy,
      status: input.status,
      needs: input.needs.map((n) => n.trim()).filter(Boolean),
      resources: input.resources.map((r) => ({ ...r, name: r.name.trim() })),
      notes: input.notes.trim(),
      updatedAt: this.now(),
      updatedById: actor.id,
      updatedByName: actor.name,
    };
    await db.put("centers", updated);
    emitChange("centers");
    return updated;
  }
}
