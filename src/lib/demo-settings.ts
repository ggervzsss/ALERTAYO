/**
 * Demo-only settings kept in localStorage: the selected persona, the
 * "Simulate offline" switch, and the simulated failure mode.
 *
 * Selecting a persona is NOT authentication. Anyone using this browser can
 * pick any persona; the prototype only simulates role-based permissions.
 */
import type { FailureMode } from "./data/network";

export interface DemoSettings {
  personaId: string;
  simulateOffline: boolean;
  failureMode: FailureMode;
}

const KEY = "alertayo.demo-settings.v1";

export const DEFAULT_SETTINGS: DemoSettings = {
  personaId: "public",
  simulateOffline: false,
  failureMode: "none",
};

type Listener = () => void;
const listeners = new Set<Listener>();
let cached: DemoSettings | null = null;

function read(): DemoSettings {
  if (cached) return cached;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    cached = raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<DemoSettings>) } : DEFAULT_SETTINGS;
  } catch {
    cached = DEFAULT_SETTINGS;
  }
  return cached;
}

export function getDemoSettings(): DemoSettings {
  return read();
}

export function getServerDemoSettings(): DemoSettings {
  return DEFAULT_SETTINGS;
}

export function updateDemoSettings(patch: Partial<DemoSettings>): void {
  cached = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    // Storage may be unavailable (private mode); settings then last for this page only.
  }
  for (const l of listeners) l();
}

export function subscribeDemoSettings(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cached = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The browser's own connectivity (separate from the simulated switch). */
export function browserOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}
