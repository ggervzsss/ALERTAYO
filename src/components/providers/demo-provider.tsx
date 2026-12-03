"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { emitChange, subscribeToChanges } from "@/lib/data/change-bus";
import type { FailureMode } from "@/lib/data/network";
import type { MockBackend } from "@/lib/data/mock-backend";
import type { DeviceStore, FlushSummary } from "@/lib/data/outbox";
import { getBackend, getDevice } from "@/lib/data/runtime";
import {
  getDemoSettings,
  getServerDemoSettings,
  subscribeDemoSettings,
  updateDemoSettings,
  type DemoSettings,
} from "@/lib/demo-settings";
import { errorMessage } from "@/lib/domain/errors";
import type { Persona } from "@/lib/domain/types";
import { getPersona, PUBLIC_PERSONA } from "@/lib/fixtures/personas";

interface DemoContextValue {
  /** True once IndexedDB is open and demo data is seeded. */
  ready: boolean;
  initError: string | null;
  /** True after the browser has loaded the saved demo settings. */
  hydrated: boolean;
  persona: Persona;
  settings: DemoSettings;
  setPersonaId: (id: string) => void;
  setSimulateOffline: (v: boolean) => void;
  setFailureMode: (m: FailureMode) => void;
  /** The browser's real connectivity. */
  browserOnline: boolean;
  /** Effective demo connectivity: browser online and not simulating offline. */
  online: boolean;
  backend: MockBackend;
  device: DeviceStore;
  /** Reports and photos waiting on this device for the current persona. */
  pendingCount: number;
  /** Reports and photos waiting on this device for all personas. */
  devicePendingCount: number;
  flushing: boolean;
  flushPending: (opts?: { quiet?: boolean }) => Promise<FlushSummary | null>;
  resetDemo: () => Promise<void>;
}

const DemoContext = createContext<DemoContextValue | null>(null);

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

const subscribeHydrated = () => () => {};

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const settings = useSyncExternalStore(subscribeDemoSettings, getDemoSettings, getServerDemoSettings);
  const hydrated = useSyncExternalStore(subscribeHydrated, () => true, () => false);
  const browserOnline = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const online = browserOnline && !settings.simulateOffline;
  const persona = getPersona(settings.personaId) ?? PUBLIC_PERSONA;

  const backend = useMemo(() => getBackend(), []);
  const device = useMemo(() => getDevice(), []);

  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [counts, setCounts] = useState({ mine: 0, all: 0 });
  const [flushing, setFlushing] = useState(false);
  const flushingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    backend
      .ensureSeeded()
      .then(() => !cancelled && setReady(true))
      .catch((err: unknown) => {
        if (!cancelled)
          setInitError(
            `Demo storage could not be opened (${errorMessage(err)}). This browser may block IndexedDB, for example in some private-browsing modes.`,
          );
      });
    return () => {
      cancelled = true;
    };
  }, [backend]);

  // Keep pending counts in sync with the outbox.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const refresh = async () => {
      const [all, photos] = await Promise.all([device.listOutbox(), device.listPendingPhotos()]);
      if (cancelled) return;
      const mine =
        all.filter((e) => e.submittedById === persona.id).length +
        photos.filter((p) => p.submittedById === persona.id).length;
      setCounts({ mine, all: all.length + photos.length });
    };
    refresh();
    const unsub = subscribeToChanges((t) => {
      if (t === "outbox" || t === "reset" || t === "incidents") refresh();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, device, persona.id]);

  const flushPending = useCallback(
    async (opts?: { quiet?: boolean }) => {
      if (flushingRef.current) return null;
      flushingRef.current = true;
      setFlushing(true);
      try {
        const summary = await device.flush();
        const photos = await device.listPendingPhotos();
        for (const p of photos) await device.retryPhoto(p.clientId);
        if (!opts?.quiet || summary.attempted > 0) {
          if (summary.waiting > 0 && summary.attempted === 0) {
            toast.info("No demo connection. Reports stay saved on this device.");
          } else if (summary.attempted === 0) {
            if (!opts?.quiet) toast.info("No pending reports to send.");
          } else if (summary.failed === 0) {
            toast.success(
              `${summary.received} pending report${summary.received === 1 ? "" : "s"} received in the demo system.`,
            );
          } else {
            toast.error(
              `${summary.received} sent, ${summary.failed} failed. Failed reports stay saved on this device — try again.`,
            );
          }
        }
        return summary;
      } catch (err) {
        toast.error(`Could not send pending reports: ${errorMessage(err)}`);
        return null;
      } finally {
        flushingRef.current = false;
        setFlushing(false);
      }
    },
    [device],
  );

  // When demo connectivity returns (or on first load while online), try to send pending reports.
  const wasOnline = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    const prev = wasOnline.current;
    wasOnline.current = online;
    if (online && prev !== true) {
      device.listOutbox().then((list) => {
        if (list.length > 0) {
          if (prev === false) toast.info("Demo connection restored. Sending pending reports…");
          void flushPending({ quiet: true });
        }
      });
    }
  }, [online, ready, device, flushPending]);

  const resetDemo = useCallback(async () => {
    await device.clearAll();
    await backend.resetDemoData();
    emitChange("reset");
  }, [backend, device]);

  const value = useMemo<DemoContextValue>(
    () => ({
      ready,
      initError,
      hydrated,
      persona,
      settings,
      setPersonaId: (id) => updateDemoSettings({ personaId: id }),
      setSimulateOffline: (v) => updateDemoSettings({ simulateOffline: v }),
      setFailureMode: (m) => updateDemoSettings({ failureMode: m }),
      browserOnline,
      online,
      backend,
      device,
      pendingCount: counts.mine,
      devicePendingCount: counts.all,
      flushing,
      flushPending,
      resetDemo,
    }),
    [ready, initError, hydrated, persona, settings, browserOnline, online, backend, device, counts, flushing, flushPending, resetDemo],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used inside <DemoProvider>");
  return ctx;
}
