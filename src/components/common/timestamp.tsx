"use client";

import { Clock } from "lucide-react";
import { useNow } from "@/hooks/use-now";
import { formatManila, formatRelative, isStale } from "@/lib/time";
import { cn } from "@/lib/utils";

/** An absolute Manila timestamp with a relative hint. */
export function TimeText({ iso, className }: { iso: string; className?: string }) {
  const now = useNow();
  return (
    <time dateTime={iso} className={className} title={formatManila(iso)} suppressHydrationWarning>
      {formatManila(iso)} <span className="text-muted-foreground">({formatRelative(iso, now)})</span>
    </time>
  );
}

/** "2 hours ago", with the exact Manila time on hover and for screen readers. */
export function RelativeTime({ iso, prefix, className }: { iso: string; prefix?: string; className?: string }) {
  const now = useNow();
  return (
    <time dateTime={iso} title={formatManila(iso)} className={className} suppressHydrationWarning>
      {prefix ? `${prefix} ` : ""}
      {formatRelative(iso, now)}
    </time>
  );
}

/** "Last updated …" line shown on every operational record. */
export function LastUpdated({
  iso,
  label = "Last updated",
  staleAfterHours,
  className,
}: {
  iso: string;
  label?: string;
  /** If set, flag the record as possibly outdated after this many hours. */
  staleAfterHours?: number;
  className?: string;
}) {
  const now = useNow();
  const stale = staleAfterHours !== undefined && isStale(iso, now, staleAfterHours);
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground", className)}>
      <Clock className="size-3.5 shrink-0" aria-hidden />
      <span>{label}:</span>
      <time dateTime={iso} className="font-medium text-foreground" suppressHydrationWarning>
        {formatManila(iso)}
      </time>
      <span suppressHydrationWarning>({formatRelative(iso, now)})</span>
      {stale ? (
        <span className="rounded border border-orange-300 bg-orange-50 px-1.5 font-semibold text-orange-900">
          May be outdated
        </span>
      ) : null}
    </p>
  );
}
