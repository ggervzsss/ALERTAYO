"use client";

import { ChevronDown, MapPin, Tent } from "lucide-react";
import { useNow } from "@/hooks/use-now";
import { Card } from "@/components/ui/card";
import { centerSummary, occupancyRatio, type CenterState } from "@/lib/domain/centers";
import { barangayName } from "@/lib/domain/constants";
import type { EvacuationCenter, ResourceLevel } from "@/lib/domain/types";
import { formatManila, formatRelative, isStale } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Each state gets one colour, always shown together with its word. */
const STATE: Record<CenterState, { text: string; tile: string; bar: string }> = {
  available: { text: "text-blue-800", tile: "bg-blue-100 text-blue-800", bar: "bg-blue-700" },
  nearly_full: { text: "text-orange-800", tile: "bg-orange-100 text-orange-800", bar: "bg-orange-600" },
  full: { text: "text-red-800", tile: "bg-red-100 text-red-800", bar: "bg-red-700" },
  standby: { text: "text-slate-700", tile: "bg-slate-100 text-slate-700", bar: "bg-slate-500" },
  closed: { text: "text-muted-foreground", tile: "bg-muted text-muted-foreground", bar: "bg-slate-400" },
};

/** Only supplies that need attention are flagged; "adequate" needs no label. */
const SUPPLY_FLAG: Partial<Record<ResourceLevel, { label: string; className: string }>> = {
  low: { label: "Running low", className: "text-orange-800" },
  out: { label: "Out", className: "text-red-800" },
};

function OccupancyBar({ center }: { center: EvacuationCenter }) {
  const { state } = centerSummary(center);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
      <div className={cn("h-full rounded-full", STATE[state].bar)} style={{ width: `${Math.max(2, occupancyRatio(center) * 100)}%` }} />
    </div>
  );
}

/** "Updated 2 hours ago", flagged when nobody has updated the center for 12 hours. */
function Updated({ iso }: { iso: string }) {
  const now = useNow();
  const stale = isStale(iso, now, 12);
  return (
    <p className={cn("mt-2 text-xs", stale ? "font-medium text-orange-900" : "text-muted-foreground")} suppressHydrationWarning>
      <time dateTime={iso} title={formatManila(iso)}>
        Updated {formatRelative(iso, now)}
      </time>
      {stale ? ", may be outdated" : null}
    </p>
  );
}

/**
 * An evacuation center: where it is, whether it is open and how much room is
 * left. Supplies, needs and notes are folded away until asked for.
 */
export function CenterCard({
  center,
  action,
}: {
  center: EvacuationCenter;
  /** An action on this center (staff: update it), placed in the card's top corner. */
  action?: React.ReactNode;
}) {
  const summary = centerSummary(center);
  const tone = STATE[summary.state];
  const showCounts = summary.state === "available" || summary.state === "nearly_full" || summary.state === "full";
  const hasMore = center.resources.length > 0 || center.needs.length > 0 || !!center.notes;

  return (
    <Card className={cn("@container p-4", summary.state === "closed" && "bg-muted/60")}>
      {/* The action sits in the top corner when the card has room, and under the details when it doesn't. */}
      <div className={cn("grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3", action && "@md:grid-cols-[auto_minmax(0,1fr)_auto]")}>
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", tone.tile)}>
          <Tent className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="leading-snug font-bold">{center.name}</h3>
          <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {center.addressLabel}, {barangayName(center.barangay)}
            </span>
          </p>

          <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className={cn("font-semibold", tone.text)}>
              <span className="sr-only">Status: </span>
              {summary.label}
            </span>
            {summary.detail ? <span>{summary.detail}</span> : null}
          </p>
          {showCounts ? (
            <div className="mt-1.5 flex items-center gap-2">
              <OccupancyBar center={center} />
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {center.occupancy}/{center.capacity}
                <span className="sr-only"> people, capacity {center.capacity}</span>
              </span>
            </div>
          ) : null}
          <Updated iso={center.updatedAt} />
        </div>
        {action ? <div className="col-start-2 mt-3 @md:col-start-3 @md:row-start-1 @md:mt-0">{action}</div> : null}
      </div>

      {hasMore ? (
        <details className="group -mx-4 mt-3 -mb-4 border-t">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span>
              Supplies and needs
              {center.needs.length > 0 ? <span className="ml-2 font-medium text-orange-800">{center.needs.length} needed</span> : null}
            </span>
            <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-3 px-4 pb-4 text-sm">
            {center.needs.length > 0 ? (
              <div>
                <h4 className="font-semibold">Needed</h4>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {center.needs.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {center.resources.length > 0 ? (
              <div>
                <h4 className="font-semibold">Supplies</h4>
                <ul className="mt-1 space-y-1">
                  {center.resources.map((r) => {
                    const flag = SUPPLY_FLAG[r.level];
                    return (
                      <li key={r.id} className="flex items-baseline justify-between gap-3">
                        <span>
                          {r.name}{" "}
                          <span className="text-muted-foreground">
                            {r.quantity} {r.unit}
                          </span>
                        </span>
                        {flag ? <span className={cn("shrink-0 font-semibold", flag.className)}>{flag.label}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            {center.notes ? <p className="text-muted-foreground">{center.notes}</p> : null}
          </div>
        </details>
      ) : null}
    </Card>
  );
}
