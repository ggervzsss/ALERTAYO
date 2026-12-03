"use client";

import Link from "next/link";
import { ChevronRight, FileClock, MapPin, ShieldCheck } from "lucide-react";
import { AdvisoryLevelBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { advisoryNotice } from "@/lib/domain/advisories";
import type { Advisory } from "@/lib/domain/types";
import { formatManila } from "@/lib/time";
import { cn } from "@/lib/utils";

const LEVEL_BORDER: Record<Advisory["level"], string> = {
  information: "border-l-blue-600",
  caution: "border-l-yellow-400",
  warning: "border-l-orange-600",
  urgent: "border-l-red-700",
};

export function SampleNotice({ advisory, className }: { advisory: Pick<Advisory, "origin">; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-1.5 rounded bg-yellow-100 px-2 py-0.5 text-xs font-bold text-yellow-950", className)}>
      <ShieldCheck className="size-3.5" aria-hidden /> {advisoryNotice(advisory)}
    </p>
  );
}

export function StatusTag({ advisory }: { advisory: Advisory }) {
  if (advisory.status === "superseded") {
    return (
      <Badge tone="neutral">
        <FileClock aria-hidden /> Outdated — replaced by an update
      </Badge>
    );
  }
  return (
    <Badge tone="blue">
      <ShieldCheck aria-hidden /> Current demo advisory
    </Badge>
  );
}

export function AdvisoryCard({
  advisory,
  href,
  compact = false,
  headingLevel = "h3",
}: {
  advisory: Advisory;
  href?: string;
  compact?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const H = headingLevel;
  const outdated = advisory.status === "superseded";
  return (
    <Card className={cn("border-l-4 p-4", LEVEL_BORDER[advisory.level], outdated && "bg-muted/60")}>
      <div className="flex flex-wrap items-center gap-2">
        <AdvisoryLevelBadge value={advisory.level} />
        <StatusTag advisory={advisory} />
        {advisory.supersedesId ? <Badge tone="orange">Update to an earlier advisory</Badge> : null}
      </div>
      <H className={cn("mt-2 text-base leading-snug font-bold", outdated && "text-muted-foreground")}>
        {href ? (
          <Link href={href} className="hover:underline">
            {advisory.title}
          </Link>
        ) : (
          advisory.title
        )}
      </H>
      <SampleNotice advisory={advisory} className="mt-1.5" />
      {!compact ? <p className="mt-2 text-sm leading-relaxed">{advisory.message}</p> : null}
      <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <span className="sr-only">Affected areas: </span>
          {advisory.affectedAreas.join(", ")}
        </span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Issued {formatManila(advisory.issuedAt)} · Source: {advisory.sourceLabel}
      </p>
      <LastUpdated iso={advisory.updatedAt} className="mt-1" staleAfterHours={advisory.status === "active" ? 24 : undefined} />
      {href ? (
        <Link
          href={href}
          className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          {compact ? "Read advisory and recommended actions" : "View details"} <ChevronRight className="size-4" aria-hidden />
          <span className="sr-only">: {advisory.title}</span>
        </Link>
      ) : null}
    </Card>
  );
}
