import Link from "next/link";
import {
  Activity,
  Backpack,
  ChevronRight,
  CloudLightning,
  Flame,
  House,
  Phone,
  Sunrise,
  Tent,
  UsersRound,
} from "lucide-react";
import { HOTLINES } from "@/lib/domain/constants";
import { GUIDES, type GuideIcon } from "@/lib/domain/preparedness";
import { cn } from "@/lib/utils";

export const GUIDE_ICONS: Record<GuideIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  house: House,
  backpack: Backpack,
  storm: CloudLightning,
  sunrise: Sunrise,
  quake: Activity,
  flame: Flame,
  family: UsersRound,
};

/** Tap-to-call emergency numbers. */
export function EmergencyHotlines({ headingId = "hotlines" }: { headingId?: string }) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="mb-2 text-base font-bold sm:text-lg">
        Emergency hotlines
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {HOTLINES.map((h) => (
          <a
            key={h.tel}
            href={`tel:${h.tel}`}
            className="flex min-h-16 items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-3 text-red-950 hover:bg-red-100 sm:px-4"
          >
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-red-700 text-white">
              <Phone className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xl leading-tight font-bold">{h.number}</span>
              <span className="block text-xs leading-snug">{h.label}</span>
            </span>
            <span className="sr-only">, tap to call</span>
          </a>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">For life-threatening emergencies, call right away.</p>
    </section>
  );
}

/** The grid of preparedness guide buttons. */
export function GuideGrid({ includeCenters = true }: { includeCenters?: boolean }) {
  const tiles = GUIDES.map((g) => ({
    href: `/prepare/${g.slug}`,
    title: g.title,
    summary: g.summary,
    Icon: GUIDE_ICONS[g.icon],
    tone: g.tone,
  }));
  if (includeCenters) {
    tiles.splice(2, 0, {
      href: "/map",
      title: "Find an evacuation center",
      summary: "See the centers near you on the map",
      Icon: Tent,
      tone: "bg-violet-100 text-violet-800",
    });
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {tiles.map((t) => (
        <li key={t.href}>
          <Link
            href={t.href}
            className="flex h-full min-h-18 items-center gap-3 rounded-xl border bg-card p-3 shadow-sm transition-colors hover:bg-accent"
          >
            <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-lg", t.tone)}>
              <t.Icon className="size-6" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-semibold">{t.title}</span>
              <span className="block text-sm leading-snug text-muted-foreground">{t.summary}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
