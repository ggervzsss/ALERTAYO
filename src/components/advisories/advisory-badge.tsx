"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { cn } from "@/lib/utils";

/**
 * Remembers on this phone which current advisories the person has already
 * seen, so the Advisories tab can show how many are new. Opening the
 * Advisories page marks every current advisory as seen.
 */

const KEY_PREFIX = "alertayo:seen-advisories:";
const EVENT = "alertayo:seen-advisories";

function read(personaId: string): string {
  try {
    return localStorage.getItem(KEY_PREFIX + personaId) ?? "[]";
  } catch {
    return "[]";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useSeenIds(personaId: string): Set<string> {
  // Subscribe to the raw string so the snapshot is stable between renders.
  const raw = useSyncExternalStore(subscribe, () => read(personaId), () => "[]");
  try {
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function useCurrentAdvisoryIds(): string[] | undefined {
  const { backend } = useApp();
  const q = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  return q.data?.filter((a) => a.status === "active").map((a) => a.id);
}

/** Number of current advisories not yet seen on this phone. */
export function useUnseenAdvisoryCount(): number {
  const { persona } = useApp();
  const seen = useSeenIds(persona.id);
  const ids = useCurrentAdvisoryIds();
  return ids ? ids.filter((id) => !seen.has(id)).length : 0;
}

/** Marks the given advisories as seen (only current ones are kept). */
export function useMarkAdvisoriesSeen(ids: string[] | undefined) {
  const { persona } = useApp();
  const key = ids?.join(",");
  useEffect(() => {
    if (key === undefined) return;
    try {
      const next = JSON.stringify(key ? key.split(",") : []);
      if (localStorage.getItem(KEY_PREFIX + persona.id) === next) return;
      localStorage.setItem(KEY_PREFIX + persona.id, next);
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // Storage blocked: the badge just stays until storage works.
    }
  }, [key, persona.id]);
}

/** Red count bubble drawn on the Advisories tab icon. */
export function AdvisoryCountBadge({ className }: { className?: string }) {
  const count = useUnseenAdvisoryCount();
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "absolute -top-1.5 -right-2.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-card",
        className,
      )}
    >
      {count > 9 ? "9+" : count}
      <span className="sr-only"> new {count === 1 ? "advisory" : "advisories"}</span>
    </span>
  );
}
