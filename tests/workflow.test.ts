import { describe, expect, it } from "vitest";
import { applyIncidentAction, availableActions } from "@/lib/domain/workflow";
import { PermissionError, WorkflowError } from "@/lib/domain/errors";
import type { Incident } from "@/lib/domain/types";
import { persona } from "./helpers";

let seq = 0;
const ctx = (actorId: string) => ({ actor: persona(actorId), now: new Date().toISOString(), newId: () => `id-${++seq}` });

function incident(overrides: Partial<Incident> = {}): Incident {
  const now = new Date().toISOString();
  return {
    id: "inc-1",
    referenceNo: "AY-0001",
    clientSubmissionId: "sub_1",
    ownerId: "res-ana",
    source: "resident_app",
    enteredById: "res-ana",
    enteredByName: "Ana",
    assistedPersonAlias: null,
    category: "flooding",
    description: "Water rising",
    barangay: "landayan",
    locationText: "Sample Street",
    pin: null,
    needsAssistance: true,
    assistanceDetails: "",
    photo: { status: "none" },
    verification: "unverified",
    response: "new",
    priority: "unassessed",
    assignments: [],
    reportedAt: now,
    receivedAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("incident workflow", () => {
  it("allows urgency to be assessed while still unverified", () => {
    const r = applyIncidentAction(incident(), { type: "set_priority", value: "urgent" }, ctx("brgy-a"));
    expect(r.incident.priority).toBe("urgent");
    expect(r.incident.verification).toBe("unverified");
    expect(r.incident.response).toBe("new");
    expect(r.events[0].visibility).toBe("internal");
  });

  it("acknowledges only new incidents and records a resident-visible event", () => {
    const r = applyIncidentAction(incident(), { type: "acknowledge" }, ctx("brgy-a"));
    expect(r.incident.response).toBe("acknowledged");
    expect(r.events.map((e) => e.type)).toEqual(["acknowledged"]);
    expect(r.events[0].visibility).toBe("resident");
    expect(() => applyIncidentAction(r.incident, { type: "acknowledge" }, ctx("brgy-a"))).toThrow(WorkflowError);
  });

  it("requires acknowledgment and a responder before assignment", () => {
    expect(() =>
      applyIncidentAction(incident(), { type: "assign", responder: persona("resp-alpha") }, ctx("city-ops")),
    ).toThrow(WorkflowError);
    const ack = applyIncidentAction(incident(), { type: "acknowledge" }, ctx("city-ops")).incident;
    expect(() =>
      applyIncidentAction(ack, { type: "assign", responder: persona("res-ana") }, ctx("city-ops")),
    ).toThrow(/Select a responder/);
    const assigned = applyIncidentAction(ack, { type: "assign", responder: persona("resp-alpha") }, ctx("city-ops"));
    expect(assigned.incident.response).toBe("assigned");
    expect(assigned.incident.assignments).toHaveLength(1);
  });

  it("reassignment ends the previous assignment", () => {
    const ack = applyIncidentAction(incident(), { type: "acknowledge" }, ctx("city-ops")).incident;
    const a1 = applyIncidentAction(ack, { type: "assign", responder: persona("resp-alpha") }, ctx("city-ops")).incident;
    const a2 = applyIncidentAction(a1, { type: "assign", responder: persona("resp-bravo") }, ctx("city-ops")).incident;
    expect(a2.assignments.filter((a) => a.endedAt === null)).toHaveLength(1);
    expect(a2.assignments[0].endReason).toBe("reassigned");
  });

  it("only the assigned responder records progress, and resolution requires a note", () => {
    let inc = applyIncidentAction(incident(), { type: "acknowledge" }, ctx("city-ops")).incident;
    inc = applyIncidentAction(inc, { type: "assign", responder: persona("resp-alpha") }, ctx("city-ops")).incident;
    expect(() =>
      applyIncidentAction(inc, { type: "record_progress", note: "On the way", shareWithResident: true }, ctx("resp-bravo")),
    ).toThrow(PermissionError);
    inc = applyIncidentAction(
      inc,
      { type: "record_progress", note: "On site", shareWithResident: true },
      ctx("resp-alpha"),
    ).incident;
    expect(inc.response).toBe("in_progress");
    expect(() => applyIncidentAction(inc, { type: "resolve", note: "  " }, ctx("resp-alpha"))).toThrow(/resolution note/);
    const done = applyIncidentAction(inc, { type: "resolve", note: "Family moved to the demo center." }, ctx("resp-alpha"));
    expect(done.incident.response).toBe("resolved");
    expect(done.incident.assignments.every((a) => a.endedAt !== null)).toBe(true);
  });

  it("keeps barangay personnel within their own barangay", () => {
    expect(availableActions(persona("brgy-b"), incident()).size).toBe(0);
    expect(() => applyIncidentAction(incident(), { type: "acknowledge" }, ctx("brgy-b"))).toThrow(PermissionError);
    expect(availableActions(persona("brgy-a"), incident()).has("acknowledge")).toBe(true);
  });

  it("residents and the public cannot act on incidents", () => {
    expect(availableActions(persona("res-ana"), incident()).size).toBe(0);
    expect(availableActions(persona("public"), incident()).size).toBe(0);
  });
});
