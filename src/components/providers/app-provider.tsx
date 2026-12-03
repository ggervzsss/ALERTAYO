"use client";

import type { RealtimeChannel, Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { emitChange, subscribeToChanges, type ChangeTopic } from "@/lib/data/change-bus";
import type { DeviceStore, FlushSummary } from "@/lib/data/outbox";
import { getBackend, getDevice, setCurrentActor } from "@/lib/data/runtime";
import type { SupabaseBackend } from "@/lib/data/supabase-backend";
import { errorMessage, PermissionError } from "@/lib/domain/errors";
import type { Persona } from "@/lib/domain/types";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";

export const GUEST: Persona = { id: "guest", role: "public", name: "Guest", title: "Guest", barangay: null };

const PROFILE_KEY = "alertayo.profile.v1";

function readCachedProfile(userId: string): Persona | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    const p = raw ? (JSON.parse(raw) as Persona) : null;
    return p && p.id === userId ? p : null;
  } catch {
    return null;
  }
}

function cacheProfile(p: Persona | null) {
  try {
    if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PROFILE_KEY);
  } catch {
    // Storage unavailable: the profile is simply loaded again next time.
  }
}

interface AppContextValue {
  /** True once the saved session (if any) has been checked. */
  ready: boolean;
  initError: string | null;
  hydrated: boolean;
  signedIn: boolean;
  /** The signed-in account's profile, or GUEST. */
  persona: Persona;
  online: boolean;
  backend: SupabaseBackend;
  device: DeviceStore;
  /** Reports and photos waiting on this device for the signed-in account. */
  pendingCount: number;
  flushing: boolean;
  flushPending: (opts?: { quiet?: boolean }) => Promise<FlushSummary | null>;
  signIn: (email: string, password: string) => Promise<Persona>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfile: (p: Persona) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

const subscribeHydrated = () => () => {};

const TABLE_TOPICS: Record<string, ChangeTopic> = {
  incidents: "incidents",
  advisories: "advisories",
  evacuation_centers: "centers",
};

function topicsFor(p: Persona): string[] {
  const topics = ["public", `user:${p.id}`];
  if (p.role === "city") topics.push("city");
  if (p.role === "barangay" && p.barangay) topics.push(`brgy:${p.barangay}`);
  return topics;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(subscribeHydrated, () => true, () => false);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const configured = supabaseConfigured();

  const backend = useMemo(() => (configured ? getBackend() : null), [configured]);
  const device = useMemo(() => (configured ? getDevice() : null), [configured]);

  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfileState] = useState<Persona | null>(null);
  const [ready, setReady] = useState(!configured);
  const [initError, setInitError] = useState<string | null>(
    configured ? null : "ALERTAYO is not connected to its server. Please contact the administrator.",
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [flushing, setFlushing] = useState(false);
  const flushingRef = useRef(false);

  const persona = session && profile ? profile : GUEST;
  const signedIn = persona.role !== "public";

  const setProfile = useCallback((p: Persona) => {
    setProfileState(p);
    cacheProfile(p);
  }, []);

  // Keep the outbox's notion of "who may send" in sync.
  useEffect(() => {
    setCurrentActor(signedIn ? persona : null);
  }, [signedIn, persona]);

  const loadProfile = useCallback(
    async (s: Session) => {
      const cached = readCachedProfile(s.user.id);
      if (cached) setProfileState(cached);
      if (!navigator.onLine) {
        if (!cached) setProfileState({ ...GUEST, id: s.user.id, role: "resident", name: s.user.email ?? "Resident", title: "Resident" });
        return;
      }
      try {
        const p = await getBackend().getMyProfile();
        setProfile(p);
      } catch (err) {
        if (err instanceof PermissionError) {
          toast.error(errorMessage(err));
          await getSupabase().auth.signOut();
          setProfileState(null);
          cacheProfile(null);
        } else if (!cached) {
          setInitError(`Could not load your account: ${errorMessage(err)}`);
        }
      }
    },
    [setProfile],
  );

  // Restore the saved session and follow sign-in / sign-out.
  useEffect(() => {
    if (!configured) return;
    const sb = getSupabase();
    let cancelled = false;
    sb.auth
      .getSession()
      .then(async ({ data }) => {
        if (cancelled) return;
        setSession(data.session);
        if (data.session) await loadProfile(data.session);
      })
      .catch((err: unknown) => setInitError(errorMessage(err)))
      .finally(() => !cancelled && setReady(true));
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_OUT") {
        setProfileState(null);
        cacheProfile(null);
      }
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [configured, loadProfile]);

  // Live updates: private broadcast channels for this account's topics.
  const topicKey = signedIn ? topicsFor(persona).join("|") : "";
  useEffect(() => {
    if (!topicKey || !online || !configured) return;
    const sb = getSupabase();
    const channels: RealtimeChannel[] = [];
    let cancelled = false;
    (async () => {
      await sb.realtime.setAuth();
      if (cancelled) return;
      for (const topic of topicKey.split("|")) {
        const ch = sb
          .channel(topic, { config: { private: true } })
          .on("broadcast", { event: "change" }, (msg) => {
            const table = (msg.payload as { table?: string } | undefined)?.table ?? "";
            emitChange(TABLE_TOPICS[table] ?? "incidents");
          })
          .subscribe();
        channels.push(ch);
      }
    })();
    return () => {
      cancelled = true;
      for (const ch of channels) void sb.removeChannel(ch);
    };
  }, [topicKey, online, configured]);

  // Refresh when the app comes back to the foreground, and every minute while visible.
  useEffect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        emitChange("incidents");
        emitChange("advisories");
        emitChange("centers");
      }
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [signedIn]);

  // Pending count for this account.
  useEffect(() => {
    if (!device || !signedIn) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const [list, photos] = await Promise.all([
          device.listOutbox({ submittedById: persona.id }),
          device.listPendingPhotos({ submittedById: persona.id }),
        ]);
        if (!cancelled) setPendingCount(list.length + photos.length);
      } catch {
        // IndexedDB unavailable (some private-browsing modes): nothing is queued.
      }
    };
    void refresh();
    const unsub = subscribeToChanges((t) => {
      if (t === "outbox" || t === "reset" || t === "incidents") void refresh();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [device, signedIn, persona.id]);

  const flushPending = useCallback(
    async (opts?: { quiet?: boolean }) => {
      if (!device || !signedIn || flushingRef.current) return null;
      flushingRef.current = true;
      setFlushing(true);
      try {
        const summary = await device.flush({ submittedById: persona.id });
        const photos = await device.listPendingPhotos({ submittedById: persona.id });
        for (const p of photos) await device.retryPhoto(p.clientId);
        if (!opts?.quiet || summary.attempted > 0) {
          if (summary.waiting > 0 && summary.attempted === 0) {
            toast.info("You're offline. Your reports stay saved on this phone and will be sent later.");
          } else if (summary.attempted === 0) {
            if (!opts?.quiet) toast.info("No reports waiting to be sent.");
          } else if (summary.failed === 0) {
            toast.success(`${summary.received} saved report${summary.received === 1 ? "" : "s"} sent.`);
          } else {
            toast.error(`${summary.received} sent, ${summary.failed} not sent. They stay saved on this phone — try again.`);
          }
        }
        return summary;
      } catch (err) {
        toast.error(`Could not send saved reports: ${errorMessage(err)}`);
        return null;
      } finally {
        flushingRef.current = false;
        setFlushing(false);
      }
    },
    [device, signedIn, persona.id],
  );

  // Send saved reports when the connection returns (or on load while online).
  const wasOnline = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready || !signedIn || !device) return;
    const prev = wasOnline.current;
    wasOnline.current = online;
    if (online && prev !== true) {
      device.listOutbox({ submittedById: persona.id }).then((list) => {
        if (list.length > 0) {
          if (prev === false) toast.info("Back online. Sending your saved reports…");
          void flushPending({ quiet: true });
        }
      });
      if (prev === false) {
        emitChange("incidents");
        emitChange("advisories");
        emitChange("centers");
      }
    }
  }, [online, ready, signedIn, device, persona.id, flushPending]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const sb = getSupabase();
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error || !data.session) {
        if (error && /invalid login credentials/i.test(error.message)) {
          throw new Error("The email or password is incorrect.");
        }
        throw new Error(error?.message ?? "Could not sign in.");
      }
      setSession(data.session);
      const p = await getBackend().getMyProfile();
      setProfile(p);
      return p;
    },
    [setProfile],
  );

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    setSession(null);
    setProfileState(null);
    cacheProfile(null);
    emitChange("reset");
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session) await loadProfile(session);
  }, [session, loadProfile]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      initError,
      hydrated,
      signedIn,
      persona,
      online,
      backend: backend as SupabaseBackend,
      device: device as DeviceStore,
      pendingCount: signedIn ? pendingCount : 0,
      flushing,
      flushPending,
      signIn,
      signOut,
      refreshProfile,
      setProfile,
    }),
    [ready, initError, hydrated, signedIn, persona, online, backend, device, pendingCount, flushing, flushPending, signIn, signOut, refreshProfile, setProfile],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
