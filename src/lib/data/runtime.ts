/**
 * Browser singletons for the prototype's data layer.
 * Swap `MockBackend` for a Supabase-backed implementation of
 * `AlertayoBackend` to connect a real server later.
 */
import { browserOnline, getDemoSettings } from "../demo-settings";
import type { NetworkConditions } from "./network";
import { MockBackend } from "./mock-backend";
import { DeviceStore } from "./outbox";

export function currentNetwork(): NetworkConditions {
  const s = getDemoSettings();
  return { online: browserOnline() && !s.simulateOffline, failureMode: s.failureMode };
}

let backend: MockBackend | null = null;
let device: DeviceStore | null = null;

export function getBackend(): MockBackend {
  if (!backend) backend = new MockBackend({ network: currentNetwork, submitLatencyMs: 700, latencyMs: 120 });
  return backend;
}

export function getDevice(): DeviceStore {
  if (!device) device = new DeviceStore(getBackend(), { network: currentNetwork });
  return device;
}
