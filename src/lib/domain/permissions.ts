/**
 * Simulated, role-based permission rules.
 *
 * These pure functions are applied consistently by the interface AND by the
 * mock backend. They are NOT a security boundary: in this prototype the
 * "actor" is whichever demo persona is selected in the browser. A real
 * deployment must enforce equivalent rules on the server (for example with
 * PostgreSQL row-level security) using authenticated identities.
 */
import type { Incident, Persona } from "./types";

export function isStaff(actor: Persona): boolean {
  return actor.role === "barangay" || actor.role === "city";
}

export function isOperations(actor: Persona): boolean {
  return isStaff(actor) || actor.role === "responder";
}

export function activeAssignment(incident: Incident) {
  return incident.assignments.find((a) => a.endedAt === null) ?? null;
}

/** Staff whose jurisdiction covers the incident. */
export function staffCoversIncident(actor: Persona, incident: Pick<Incident, "barangay">): boolean {
  if (actor.role === "city") return true;
  if (actor.role === "barangay") return actor.barangay !== null && actor.barangay === incident.barangay;
  return false;
}

export function isAssignedResponder(actor: Persona, incident: Incident): boolean {
  return actor.role === "responder" && activeAssignment(incident)?.responderId === actor.id;
}

/** Whether the actor may see this incident at all. */
export function canViewIncident(actor: Persona, incident: Incident): boolean {
  switch (actor.role) {
    case "public":
      return false;
    case "resident":
      return incident.ownerId === actor.id;
    case "barangay":
    case "city":
      return staffCoversIncident(actor, incident);
    case "responder":
      return isAssignedResponder(actor, incident);
  }
}

/** Whether the actor may see staff-only (internal) notes and assignment details. */
export function canSeeInternal(actor: Persona, incident: Incident): boolean {
  return staffCoversIncident(actor, incident) || isAssignedResponder(actor, incident);
}

export function filterVisibleIncidents(actor: Persona, incidents: Incident[]): Incident[] {
  return incidents.filter((i) => canViewIncident(actor, i));
}

export function canSubmitReport(actor: Persona): boolean {
  return actor.role === "resident" || isStaff(actor);
}

export function canManageAdvisories(actor: Persona): boolean {
  return actor.role === "city";
}

export function canManageCenters(actor: Persona): boolean {
  return actor.role === "city";
}
