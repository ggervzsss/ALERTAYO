"use client";

import { MapPin, Package, TriangleExclamationPoint } from "lucide-react";
import { CapacityBadge, CenterStatusBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { availableSpaces, capacityLevel, occupancyRatio } from "@/lib/domain/centers";
import { barangayName } from "@/lib/domain/constants";
import type { EvacuationCenter, ResourceLevel } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const RESOURCE_TONE: Record<ResourceLevel, { tone: "blue" | "orange" | "red"; label: string }> = {
  adequate: { tone: "blue", label: "Adequate" },
  low: { tone: "orange", label: "Low" },
  out: { tone: "red", label: "Out" },
};

export function OccupancyBar({ center }: { center: EvacuationCenter }) {
  const ratio = occupancyRatio(center);
  const level = capacityLevel(center);
  return (
    <div
      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label={`${Math.round(ratio * 100)}% of capacity used`}
    >
      <div
        className={cn(
          "h-full rounded-full",
          level === "full" ? "bg-red-700" : level === "nearly_full" ? "bg-orange-600" : "bg-blue-700",
        )}
        style={{ width: `${Math.max(2, ratio * 100)}%` }}
      />
    </div>
  );
}

export function CenterCard({ center, compact = false }: { center: EvacuationCenter; compact?: boolean }) {
  const spaces = availableSpaces(center);
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <CenterStatusBadge value={center.status} />
        {center.status === "open" || center.status === "full" ? <CapacityBadge center={center} /> : null}
        {center.needs.length > 0 ? (
          <Badge tone="orange">
            <TriangleExclamationPoint aria-hidden /> {center.needs.length} outstanding need{center.needs.length === 1 ? "" : "s"}
          </Badge>
        ) : null}
      </div>
      <h3 className="mt-2 font-bold leading-snug">{center.name}</h3>
      <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted-foreground">
        <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
        {barangayName(center.barangay)} · {center.addressLabel}
      </p>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted p-2">
          <dt className="text-xs text-muted-foreground">Capacity</dt>
          <dd className="text-lg font-bold">{center.capacity}</dd>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <dt className="text-xs text-muted-foreground">Occupancy (demo)</dt>
          <dd className="text-lg font-bold">{center.occupancy}</dd>
        </div>
        <div className={cn("rounded-lg p-2", spaces === 0 ? "bg-red-50" : spaces / Math.max(center.capacity, 1) <= 0.1 ? "bg-orange-50" : "bg-blue-50")}>
          <dt className="text-xs text-muted-foreground">Available</dt>
          <dd className="text-lg font-bold">{spaces}</dd>
        </div>
      </dl>
      <div className="mt-2">
        <OccupancyBar center={center} />
      </div>

      {!compact ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-semibold">
              <Package className="size-4" aria-hidden /> Supplies
            </h4>
            {center.resources.length === 0 ? (
              <p className="text-sm text-muted-foreground">No supplies listed.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {center.resources.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>
                      {r.name}: {r.quantity} {r.unit}
                    </span>
                    <Badge tone={RESOURCE_TONE[r.level].tone}>{RESOURCE_TONE[r.level].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-semibold">
              <TriangleExclamationPoint className="size-4" aria-hidden /> Outstanding needs
            </h4>
            {center.needs.length === 0 ? (
              <p className="text-sm text-muted-foreground">None reported.</p>
            ) : (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
                {center.needs.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
      {center.notes && !compact ? <p className="mt-2 text-sm text-muted-foreground">{center.notes}</p> : null}
      <LastUpdated iso={center.updatedAt} className="mt-3" staleAfterHours={12} />
    </Card>
  );
}
