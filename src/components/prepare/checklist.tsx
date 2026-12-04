"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { checklistItemId, type GuideSection } from "@/lib/domain/preparedness";

const KEY_PREFIX = "alertayo:checklist:";

function load(slug: string): Set<string> {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + slug);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

/** A tickable checklist whose state is remembered on this phone. */
export function Checklist({ slug, sections }: { slug: string; sections: GuideSection[] }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const total = sections.reduce((n, s) => n + s.items.length, 0);

  useEffect(() => {
    // localStorage is only readable in the browser, after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time load from device storage
    setDone(load(slug));
    setLoaded(true);
  }, [slug]);

  function toggle(id: string) {
    setDone((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(KEY_PREFIX + slug, JSON.stringify([...next]));
      } catch {
        // Storage full or blocked: the ticks still work for this visit.
      }
      return next;
    });
  }

  function reset() {
    setDone(new Set());
    try {
      localStorage.removeItem(KEY_PREFIX + slug);
    } catch {}
  }

  const count = loaded ? done.size : 0;
  const pct = total ? Math.round((count / total) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card className="sticky top-2 z-10 p-3">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-semibold" aria-live="polite">
            {count} of {total} packed
          </span>
          {count > 0 ? (
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw aria-hidden /> Start over
            </Button>
          ) : null}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </Card>
      {sections.map((s, si) => (
        <Card key={s.heading} className="p-4">
          <h2 className="text-lg font-bold">{s.heading}</h2>
          <ul className="mt-2 space-y-1">
            {s.items.map((it, ii) => {
              const id = checklistItemId(si, ii);
              const checked = done.has(id);
              return (
                <li key={id}>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-accent">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(id)}
                      className="mt-0.5 size-5 shrink-0 accent-(--primary)"
                    />
                    <span className={checked ? "text-sm leading-relaxed text-muted-foreground line-through" : "text-sm leading-relaxed"}>
                      {it}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
