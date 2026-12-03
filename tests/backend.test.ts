import { describe, expect, it } from "vitest";
import { NetworkError, NotFoundError, PermissionError } from "@/lib/domain/errors";
import { makeEnv, persona, validInput } from "./helpers";

const envelope = (clientId: string, ownerId: string | null = "res-ana", source: "resident_app" | "assistance_desk" = "resident_app") => ({
  clientId,
  source,
  ownerId,
  reportedAt: new Date().toISOString(),
  input: validInput(source === "assistance_desk" ? { assistedPersonAlias: "J.D." } : {}),
});

describe("mock backend", () => {
  it("seeds only once", async () => {
    const { backend } = makeEnv();
    expect(await backend.ensureSeeded()).toBe(true);
    expect(await backend.ensureSeeded()).toBe(false);
    const all = await backend.listIncidents(persona("city-ops"));
    expect(all).toHaveLength(10);
    expect(await backend.listAdvisories()).toHaveLength(3);
    expect(await backend.listCenters()).toHaveLength(3);
  });

  it("creates a new, unverified, unassessed incident with a single receipt event", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const { incident, alreadyReceived } = await backend.submitReport(persona("res-ana"), envelope("sub_a"));
    expect(alreadyReceived).toBe(false);
    expect(incident.response).toBe("new");
    expect(incident.verification).toBe("unverified");
    expect(incident.priority).toBe("unassessed");
    expect(incident.assignments).toEqual([]);
    const detail = await backend.getIncident(persona("res-ana"), incident.id);
    expect(detail.events.map((e) => e.type)).toEqual(["received"]);
  });

  it("is idempotent by client submission ID", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const first = await backend.submitReport(persona("res-ana"), envelope("sub_same"));
    const second = await backend.submitReport(persona("res-ana"), envelope("sub_same"));
    expect(second.alreadyReceived).toBe(true);
    expect(second.incident.id).toBe(first.incident.id);
    const all = await backend.listIncidents(persona("city-ops"));
    expect(all.filter((i) => i.clientSubmissionId === "sub_same")).toHaveLength(1);
    const detail = await backend.getIncident(persona("city-ops"), first.incident.id);
    expect(detail.events.filter((e) => e.type === "received")).toHaveLength(1);
  });

  it("rejects submissions when the demo connection is offline", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setOnline(false);
    await expect(env.backend.submitReport(persona("res-ana"), envelope("sub_off"))).rejects.toBeInstanceOf(NetworkError);
  });

  it("filters incidents by role and jurisdiction", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const ana = await backend.listIncidents(persona("res-ana"));
    expect(ana.length).toBeGreaterThan(0);
    expect(ana.every((i) => i.ownerId === "res-ana")).toBe(true);

    const brgyA = await backend.listIncidents(persona("brgy-a"));
    expect(brgyA.length).toBeGreaterThan(0);
    expect(brgyA.every((i) => i.barangay === "landayan")).toBe(true);

    const brgyB = await backend.listIncidents(persona("brgy-b"));
    expect(brgyB.every((i) => i.barangay === "poblacion")).toBe(true);

    const alpha = await backend.listIncidents(persona("resp-alpha"));
    expect(alpha.length).toBeGreaterThan(0);
    expect(alpha.every((i) => i.assignments.some((a) => a.responderId === "resp-alpha" && a.endedAt === null))).toBe(true);

    expect(await backend.listIncidents(persona("public"))).toEqual([]);

    const city = await backend.listIncidents(persona("city-ops"));
    expect(city.length).toBe(brgyA.length + brgyB.length);
  });

  it("hides other barangays' and other residents' incidents on direct access", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const bIncident = (await backend.listIncidents(persona("brgy-b")))[0];
    await expect(backend.getIncident(persona("brgy-a"), bIncident.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      backend.performAction(persona("brgy-a"), bIncident.id, { type: "add_note", note: "hello", visibility: "internal" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    const anaIncident = (await backend.listIncidents(persona("res-ana")))[0];
    await expect(backend.getIncident(persona("res-ben"), anaIncident.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("hides internal notes and staff details from residents", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const { incident } = await backend.submitReport(persona("res-ana"), envelope("sub_notes"));
    await backend.performAction(persona("brgy-a"), incident.id, { type: "acknowledge" });
    await backend.performAction(persona("brgy-a"), incident.id, {
      type: "add_note",
      note: "Staff-only detail",
      visibility: "internal",
    });
    await backend.performAction(persona("city-ops"), incident.id, {
      type: "assign",
      responder: persona("resp-alpha"),
      instructions: "Secret instruction",
    });
    const asResident = await backend.getIncident(persona("res-ana"), incident.id);
    const text = JSON.stringify(asResident);
    expect(text).not.toContain("Staff-only detail");
    expect(text).not.toContain("Secret instruction");
    expect(text).not.toContain("Rosa Lim");
    expect(asResident.events.every((e) => e.visibility === "resident")).toBe(true);
    const asStaff = await backend.getIncident(persona("city-ops"), incident.id);
    expect(JSON.stringify(asStaff)).toContain("Staff-only detail");
  });

  it("public incidents exclude private details", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const pub = await backend.listPublicIncidents();
    expect(pub.length).toBeGreaterThan(0);
    const text = JSON.stringify(pub);
    for (const forbidden of ["Ana", "Ben", "Carla", "Sample Street", "AY-0", "description", "ownerId", "photo", "Mr. T"]) {
      expect(text).not.toContain(forbidden);
    }
    const city = await backend.listIncidents(persona("city-ops"));
    const pinned = city.find((i) => i.pin && i.verification === "verified")!;
    expect(pub.some((p) => p.approxArea.lat === pinned.pin!.lat && p.approxArea.lng === pinned.pin!.lng)).toBe(false);
    // Unverified or disputed reports are never shown publicly.
    expect(pub.length).toBe(city.filter((i) => i.verification === "verified").length);
  });

  it("records assistance-desk entries with their source and staff persona", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const { incident } = await backend.submitReport(persona("brgy-a"), envelope("sub_desk", null, "assistance_desk"));
    expect(incident.source).toBe("assistance_desk");
    expect(incident.enteredById).toBe("brgy-a");
    expect(incident.ownerId).toBeNull();
    await expect(
      backend.submitReport(persona("resp-alpha"), envelope("sub_x", null, "assistance_desk")),
    ).rejects.toBeInstanceOf(PermissionError);
    await expect(backend.submitReport(persona("res-ben"), envelope("sub_y", "res-ana"))).rejects.toBeInstanceOf(
      PermissionError,
    );
  });

  it("preserves published advisory wording when issuing an update", async () => {
    const { backend } = makeEnv();
    await backend.ensureSeeded();
    const original = await backend.publishAdvisory(persona("city-ops"), {
      title: "Demo advisory title",
      message: "Original wording of the advisory.",
      level: "caution",
      affectedAreas: ["Demo Barangay A"],
      recommendedActions: [],
    });
    const update = await backend.issueAdvisoryUpdate(persona("city-ops"), original.id, {
      title: "Demo advisory title (corrected)",
      message: "Corrected wording.",
      level: "warning",
      affectedAreas: ["Demo Barangay A"],
      recommendedActions: [],
      changeSummary: "Corrected the affected area.",
    });
    const stored = await backend.getAdvisory(original.id);
    expect(stored?.message).toBe("Original wording of the advisory.");
    expect(stored?.status).toBe("superseded");
    expect(stored?.supersededById).toBe(update.id);
    expect(update.supersedesId).toBe(original.id);
    await expect(
      backend.publishAdvisory(persona("brgy-a"), {
        title: "Not allowed",
        message: "Barangay cannot publish.",
        level: "caution",
        affectedAreas: ["Demo Barangay A"],
        recommendedActions: [],
      }),
    ).rejects.toBeInstanceOf(PermissionError);
  });
});
