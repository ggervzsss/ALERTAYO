/**
 * Incident workflow rules (pure functions).
 *
 * Delivery, verification, response and priority are independent:
 * - A report can be urgent while still unverified.
 * - Verification is never required before assessing urgency or coordinating help.
 * - Receiving a report never acknowledges, assigns or resolves it.
 * - Assignment requires choosing a responder; resolution requires a note.
 *
 * Every successful action returns the updated incident plus one or more
 * append-only events. Callers persist both; events are never modified.
 */
import { activeAssignment, isAssignedResponder, staffCoversIncident } from "./permissions";
import { PermissionError, WorkflowError } from "./errors";
import { PRIORITY_LABELS, RESPONSE_LABELS, VERIFICATION_LABELS } from "./constants";
import type {
  EventVisibility,
  Incident,
  IncidentEvent,
  IncidentEventType,
  Persona,
  Priority,
  ResponseState,
  VerificationState,
} from "./types";

export const NOTE_MIN = 3;
export const RESOLUTION_NOTE_MIN = 5;
export const NOTE_MAX = 1000;

export type IncidentAction =
  | { type: "acknowledge"; note?: string }
  | { type: "set_verification"; value: VerificationState; note?: string }
  | { type: "set_priority"; value: Priority; note?: string }
  | { type: "assign"; responder: Persona; instructions?: string }
  | { type: "record_progress"; note: string; shareWithResident: boolean }
  | { type: "add_note"; note: string; visibility: EventVisibility }
  | { type: "resolve"; note: string };

export type IncidentActionType = IncidentAction["type"];

export interface ActionContext {
  actor: Persona;
  now: string;
  newId: () => string;
}

export interface ActionResult {
  incident: Incident;
  events: IncidentEvent[];
}

const ASSIGNABLE_FROM: ResponseState[] = ["acknowledged", "assigned", "in_progress"];

/** Which actions the actor may take on this incident right now. */
export function availableActions(actor: Persona, incident: Incident): Set<IncidentActionType> {
  const out = new Set<IncidentActionType>();
  const staff = staffCoversIncident(actor, incident);
  const responder = isAssignedResponder(actor, incident);
  const open = incident.response !== "resolved";

  if (staff) {
    if (incident.response === "new") out.add("acknowledge");
    if (open) {
      out.add("set_verification");
      out.add("set_priority");
    }
    if (ASSIGNABLE_FROM.includes(incident.response)) out.add("assign");
    if (["acknowledged", "assigned", "in_progress"].includes(incident.response)) out.add("resolve");
    out.add("add_note");
  }
  if (responder) {
    if (incident.response === "assigned" || incident.response === "in_progress") {
      out.add("record_progress");
      out.add("resolve");
    }
    out.add("add_note");
  }
  return out;
}

function requireNote(note: string | undefined, min: number, label: string): string {
  const trimmed = (note ?? "").trim();
  if (trimmed.length < min) throw new WorkflowError(`${label} is required (at least ${min} characters).`);
  if (trimmed.length > NOTE_MAX) throw new WorkflowError(`${label} must be under ${NOTE_MAX} characters.`);
  return trimmed;
}

function optionalNote(note: string | undefined): string | null {
  const trimmed = (note ?? "").trim();
  if (trimmed.length > NOTE_MAX) throw new WorkflowError(`Notes must be under ${NOTE_MAX} characters.`);
  return trimmed.length ? trimmed : null;
}

function makeEvent(
  ctx: ActionContext,
  incident: Incident,
  type: IncidentEventType,
  visibility: EventVisibility,
  note: string | null,
  data: Record<string, string> = {},
): IncidentEvent {
  return {
    id: ctx.newId(),
    incidentId: incident.id,
    at: ctx.now,
    actorId: ctx.actor.id,
    actorName: ctx.actor.name,
    actorRole: ctx.actor.role,
    type,
    note,
    visibility,
    data,
  };
}

/**
 * Applies an action. Throws PermissionError if the actor may not perform it,
 * or WorkflowError if the incident's state does not allow it.
 */
export function applyIncidentAction(
  incident: Incident,
  action: IncidentAction,
  ctx: ActionContext,
): ActionResult {
  const allowed = availableActions(ctx.actor, incident);
  if (!allowed.has(action.type)) {
    const coversOrAssigned = staffCoversIncident(ctx.actor, incident) || isAssignedResponder(ctx.actor, incident);
    if (!coversOrAssigned) throw new PermissionError();
    throw new WorkflowError(
      `This action is not available while the incident is "${RESPONSE_LABELS[incident.response]}".`,
    );
  }

  const next: Incident = { ...incident, assignments: incident.assignments.map((a) => ({ ...a })), updatedAt: ctx.now };
  const events: IncidentEvent[] = [];

  switch (action.type) {
    case "acknowledge": {
      next.response = "acknowledged";
      events.push(makeEvent(ctx, next, "acknowledged", "resident", null));
      const note = optionalNote(action.note);
      if (note) events.push(makeEvent(ctx, next, "note", "internal", note));
      break;
    }
    case "set_verification": {
      if (action.value === incident.verification) {
        throw new WorkflowError(`The report is already marked "${VERIFICATION_LABELS[action.value]}".`);
      }
      next.verification = action.value;
      events.push(
        makeEvent(ctx, next, "verification_changed", "resident", null, {
          from: incident.verification,
          to: action.value,
        }),
      );
      const note = optionalNote(action.note);
      if (note) events.push(makeEvent(ctx, next, "note", "internal", note));
      break;
    }
    case "set_priority": {
      if (action.value === incident.priority) {
        throw new WorkflowError(`Priority is already "${PRIORITY_LABELS[action.value]}".`);
      }
      next.priority = action.value;
      events.push(
        makeEvent(ctx, next, "priority_changed", "internal", optionalNote(action.note), {
          from: incident.priority,
          to: action.value,
        }),
      );
      break;
    }
    case "assign": {
      if (!action.responder || action.responder.role !== "responder") {
        throw new WorkflowError("Select a responder to assign.");
      }
      const current = activeAssignment(incident);
      if (current?.responderId === action.responder.id) {
        throw new WorkflowError(`${action.responder.name} is already assigned.`);
      }
      for (const a of next.assignments) {
        if (a.endedAt === null) {
          a.endedAt = ctx.now;
          a.endReason = "reassigned";
        }
      }
      next.assignments.push({
        id: ctx.newId(),
        responderId: action.responder.id,
        responderName: action.responder.name,
        assignedById: ctx.actor.id,
        assignedByName: ctx.actor.name,
        assignedAt: ctx.now,
        instructions: optionalNote(action.instructions),
        endedAt: null,
        endReason: null,
      });
      next.response = "assigned";
      events.push(
        makeEvent(ctx, next, "assigned", "resident", null, {
          responderId: action.responder.id,
          responderName: action.responder.name,
          reassigned: current ? "true" : "false",
        }),
      );
      break;
    }
    case "record_progress": {
      const note = requireNote(action.note, NOTE_MIN, "A progress note");
      next.response = "in_progress";
      events.push(makeEvent(ctx, next, "progress", action.shareWithResident ? "resident" : "internal", note));
      break;
    }
    case "add_note": {
      const note = requireNote(action.note, NOTE_MIN, "A note");
      events.push(makeEvent(ctx, next, "note", action.visibility, note));
      break;
    }
    case "resolve": {
      const note = requireNote(action.note, RESOLUTION_NOTE_MIN, "A resolution note");
      next.response = "resolved";
      for (const a of next.assignments) {
        if (a.endedAt === null) {
          a.endedAt = ctx.now;
          a.endReason = "resolved";
        }
      }
      events.push(makeEvent(ctx, next, "resolved", "resident", note));
      break;
    }
  }

  return { incident: next, events };
}

/** Human-readable summary of an event, used in timelines. */
export function describeEvent(e: IncidentEvent, audience: "resident" | "staff"): string {
  switch (e.type) {
    case "received":
      return "Received in the demo system";
    case "photo_received":
      return "Photo received";
    case "acknowledged":
      return "Acknowledged by demo staff";
    case "verification_changed":
      return `Verification: ${VERIFICATION_LABELS[(e.data.to as VerificationState) ?? "unverified"]}`;
    case "priority_changed":
      return `Priority: ${PRIORITY_LABELS[(e.data.to as Priority) ?? "unassessed"]}`;
    case "assigned":
      return audience === "resident"
        ? "Assistance assigned — simulated response"
        : `${e.data.reassigned === "true" ? "Reassigned" : "Assigned"} to ${e.data.responderName ?? "a responder"}`;
    case "progress":
      return "Response progress update";
    case "note":
      return audience === "staff" && e.visibility === "internal" ? "Internal note" : "Update";
    case "resolved":
      return "Resolved";
  }
}
