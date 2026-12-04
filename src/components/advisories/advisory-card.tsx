"use client";

import Link from "next/link";
import { ChevronRight, FileClock, Info, MapPin, OctagonExclamationPoint, Siren, TriangleExclamationPoint } from "lucide-react";
import { RelativeTime } from "@/components/common/timestamp";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ADVISORY_LEVEL_LABELS } from "@/lib/domain/constants";
import type { Advisory, AdvisoryLevel } from "@/lib/domain/types";
import { formatManila } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Each level gets one icon and one colour, used together so colour is never the only cue. */
const LEVEL: Record<AdvisoryLevel, { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; text: string; tile: string; card?: string }> = {
  information: { icon: Info, text: "text-blue-800", tile: "bg-blue-100 text-blue-800" },
  caution: { icon: TriangleExclamationPoint, text: "text-yellow-800", tile: "bg-yellow-100 text-yellow-800" },
  warning: { icon: OctagonExclamationPoint, text: "text-orange-800", tile: "bg-orange-100 text-orange-800", card: "border-orange-300" },
  urgent: { icon: Siren, text: "text-red-800", tile: "bg-red-700 text-white", card: "border-red-400 bg-red-50/60" },
};

/** "Landayan, San Roque +3 more" */
function shortAreas(areas: string[], max = 2): string {
  if (areas.length <= max) return areas.join(", ");
  return `${areas.slice(0, max).join(", ")} +${areas.length - max} more`;
}

/**
 * An advisory. With `href` it is a list item: the whole card opens the
 * advisory, and the message is cut to a short preview. Without it, it is the
 * full advisory at the top of the detail page.
 */
export function AdvisoryCard({
  advisory,
  href,
  compact = false,
  headingLevel = "h3",
}: {
  advisory: Advisory;
  href?: string;
  /** In a list: hide the message preview (used for outdated advisories in the staff history). */
  compact?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const H = headingLevel;
  const outdated = advisory.status === "superseded";
  const level = LEVEL[advisory.level];
  const LevelIcon = level.icon;
  const isList = !!href;

  return (
    <Card
      className={cn(
        "relative p-4",
        !outdated && level.card,
        outdated && "bg-muted/60",
        isList && "transition-colors hover:bg-accent has-focus-visible:outline-3 has-focus-visible:outline-ring",
      )}
    >
      <div className="flex items-start gap-3">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-lg", outdated ? "bg-muted text-muted-foreground" : level.tile)}>
          <LevelIcon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className={cn("font-semibold", outdated ? "text-muted-foreground" : level.text)}>
              <span className="sr-only">Level: </span>
              {ADVISORY_LEVEL_LABELS[advisory.level]}
            </span>
            <RelativeTime
              iso={advisory.issuedAt}
              prefix={advisory.supersedesId ? "Updated" : "Issued"}
              className="text-muted-foreground"
            />
            {outdated ? (
              <Badge tone="neutral">
                <FileClock aria-hidden /> Outdated
              </Badge>
            ) : null}
          </p>
          <H className={cn("mt-1 text-base leading-snug font-bold", outdated && "text-muted-foreground")}>
            {isList ? (
              // Stretched link: the whole card is the tap target.
              <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-xl">
                {advisory.title}
              </Link>
            ) : (
              advisory.title
            )}
          </H>
          {!compact ? (
            <p className={cn("mt-1 text-sm leading-relaxed", isList && "line-clamp-2 text-muted-foreground")}>{advisory.message}</p>
          ) : null}
          <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="sr-only">Affected areas: </span>
              {isList ? shortAreas(advisory.affectedAreas) : advisory.affectedAreas.join(", ")}
            </span>
          </p>
          {!isList ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {advisory.supersedesId ? "Updated" : "Issued"} {formatManila(advisory.issuedAt)} by {advisory.sourceLabel}
            </p>
          ) : null}
        </div>
        {isList ? <ChevronRight className="mt-2 size-5 shrink-0 text-muted-foreground" aria-hidden /> : null}
      </div>
    </Card>
  );
}
