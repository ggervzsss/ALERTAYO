import { describe, expect, it } from "vitest";
import { DeviceStore } from "@/lib/data/outbox";
import { MockBackend } from "./mock/mock-backend";
import { makeEnv, persona, tinyPhoto, validInput } from "./helpers";
import { getPersona } from "./mock/personas";

const enqueueAna = (device: DeviceStore, overrides = {}) =>
  device.enqueue({ submittedById: "res-ana", ownerId: "res-ana", source: "resident_app", input: validInput(overrides) });

describe("offline outbox", () => {
  it("keeps offline reports on the device and invisible to operations", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setOnline(false);
    const before = (await env.backend.listIncidents(persona("city-ops"))).length;
    const entry = await enqueueAna(env.device);
    const outcome = await env.device.deliver(entry.clientId);
    expect(outcome.status).toBe("waiting_for_connection");
    expect((await env.device.getQueued(entry.clientId))?.delivery).toBe("saved_on_device");
    expect((await env.backend.listIncidents(persona("city-ops"))).length).toBe(before);
    expect((await env.backend.listIncidents(persona("brgy-a"))).some((i) => i.clientSubmissionId === entry.clientId)).toBe(
      false,
    );
  });

  it("delivers queued reports when connectivity returns, through the same submission path", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setOnline(false);
    const a = await enqueueAna(env.device);
    const b = await enqueueAna(env.device, { description: "Second report from offline mode." });
    env.setOnline(true);
    const summary = await env.device.flush();
    expect(summary).toMatchObject({ attempted: 2, received: 2, failed: 0 });
    expect(await env.device.listOutbox()).toEqual([]);
    const city = await env.backend.listIncidents(persona("city-ops"));
    expect(city.filter((i) => [a.clientId, b.clientId].includes(i.clientSubmissionId))).toHaveLength(2);
  });

  it("does not mark a report received until the submission succeeds", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setFailure("fail_before_receipt");
    const entry = await enqueueAna(env.device);
    const outcome = await env.device.deliver(entry.clientId);
    expect(outcome.status).toBe("failed");
    const queued = await env.device.getQueued(entry.clientId);
    expect(queued?.delivery).toBe("failed");
    expect(queued?.attempts).toBe(1);
    expect(await env.backend.findIncidentByClientId(persona("city-ops"), entry.clientId)).toBeNull();

    env.setFailure("none");
    const retry = await env.device.deliver(entry.clientId);
    expect(retry.status).toBe("received");
    expect(await env.device.getQueued(entry.clientId)).toBeNull();
  });

  it("repeated retries after a lost confirmation never create duplicates", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setFailure("fail_after_receipt");
    const entry = await enqueueAna(env.device);
    const first = await env.device.deliver(entry.clientId);
    expect(first.status).toBe("failed");
    // The system did receive it, but the device does not know yet.
    expect(await env.device.getQueued(entry.clientId)).not.toBeNull();

    const second = await env.device.deliver(entry.clientId);
    expect(second.status).toBe("received");
    if (second.status === "received") expect(second.alreadyReceived).toBe(true);
    await env.device.flush();
    await env.device.flush();

    const city = await env.backend.listIncidents(persona("city-ops"));
    const matches = city.filter((i) => i.clientSubmissionId === entry.clientId);
    expect(matches).toHaveLength(1);
    const detail = await env.backend.getIncident(persona("city-ops"), matches[0].id);
    expect(detail.events.filter((e) => e.type === "received")).toHaveLength(1);
    expect(detail.events.filter((e) => e.type === "acknowledged")).toHaveLength(0);
  });

  it("concurrent deliveries of the same report create one incident", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    const entry = await enqueueAna(env.device);
    await Promise.all([env.device.deliver(entry.clientId), env.device.deliver(entry.clientId), env.device.flush()]);
    const city = await env.backend.listIncidents(persona("city-ops"));
    expect(city.filter((i) => i.clientSubmissionId === entry.clientId)).toHaveLength(1);
  });

  it("an optional photo failure does not block the report", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setFailure("photo_upload_fails");
    const entry = await enqueueAna(env.device, { photo: tinyPhoto });
    const outcome = await env.device.deliver(entry.clientId);
    expect(outcome.status).toBe("received");
    if (outcome.status === "received") {
      expect(outcome.photoPending).toBe(true);
      expect(outcome.incident.photo.status).toBe("pending_upload");
    }
    expect(await env.device.listPendingPhotos()).toHaveLength(1);
    expect((await env.device.retryPhoto(entry.clientId)).ok).toBe(false);
    env.setFailure("none");
    expect((await env.device.retryPhoto(entry.clientId)).ok).toBe(true);
    expect(await env.device.listPendingPhotos()).toHaveLength(0);
    const inc = await env.backend.findIncidentByClientId(persona("res-ana"), entry.clientId);
    expect(inc?.photo.status).toBe("received");
  });

  it("persists drafts and queued reports across reloads and keeps the original owner", async () => {
    const env = makeEnv();
    await env.backend.ensureSeeded();
    env.setOnline(false);
    const entry = await enqueueAna(env.device);
    await env.device.saveDraft("res-ben", 1, validInput({ barangay: "poblacion", description: "Draft in progress" }));

    // Simulate a page refresh: brand-new instances over the same databases.
    const backend2 = new MockBackend({ dbName: (env.backend as unknown as { opts: { dbName: string } }).opts.dbName, network: () => env.net });
    const device2 = new DeviceStore(backend2, {
      dbName: (env.device as unknown as { opts: { dbName: string } }).opts.dbName,
      network: () => env.net,
      resolveActor: (id) => getPersona(id) ?? null,
    });
    expect((await device2.getQueued(entry.clientId))?.ownerId).toBe("res-ana");
    expect((await device2.getDraft("res-ben"))?.input.description).toBe("Draft in progress");
    expect(await device2.listOutbox({ submittedById: "res-ben" })).toEqual([]);

    env.setOnline(true);
    await device2.flush();
    const inc = await backend2.findIncidentByClientId(persona("res-ana"), entry.clientId);
    expect(inc?.ownerId).toBe("res-ana");
    expect(await backend2.findIncidentByClientId(persona("res-ben"), entry.clientId)).toBeNull();
  });
});
