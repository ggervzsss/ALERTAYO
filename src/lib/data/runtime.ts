/**
 * Browser singletons for the data layer: the Supabase-backed API and the
 * on-device store (outbox, drafts, photos waiting to be sent).
 */
import { getSupabase } from "../supabase/client";
import type { Persona } from "../domain/types";
import type { NetworkConditions } from "./network";
import { DeviceStore } from "./outbox";
import { SupabaseBackend } from "./supabase-backend";

export function currentNetwork(): NetworkConditions {
  const online = typeof navigator === "undefined" ? true : navigator.onLine;
  return { online, failureMode: "none" };
}

let backend: SupabaseBackend | null = null;
let device: DeviceStore | null = null;
let currentActor: Persona | null = null;

/** The provider keeps this in sync with the signed-in account. */
export function setCurrentActor(actor: Persona | null): void {
  currentActor = actor;
}

export function getBackend(): SupabaseBackend {
  if (!backend) backend = new SupabaseBackend(getSupabase());
  return backend;
}

export function getDevice(): DeviceStore {
  if (!device) {
    device = new DeviceStore(getBackend(), {
      network: currentNetwork,
      // Only the account that saved a report on this device can send it.
      resolveActor: (id) => (currentActor && currentActor.id === id ? currentActor : null),
    });
  }
  return device;
}
