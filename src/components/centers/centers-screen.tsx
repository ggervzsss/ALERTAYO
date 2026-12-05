"use client";

import { PageLayout } from "@/components/layout/page";
import { Tent } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { centerState, type CenterState } from "@/lib/domain/centers";
import type { EvacuationCenter } from "@/lib/domain/types";
import { CenterCard } from "./center-card";

/** Centers people can go to now come first. */
const ORDER: Record<CenterState, number> = { available: 0, nearly_full: 1, full: 2, standby: 3, closed: 4 };

function byAvailability(centers: EvacuationCenter[]): EvacuationCenter[] {
  return [...centers].sort((a, b) => ORDER[centerState(a)] - ORDER[centerState(b)]);
}

export function CentersScreen() {
  const { backend } = useApp();
  const q = useLiveQuery(() => backend.listCenters(), [backend], ["centers"]);
  return (
    <PageLayout>
      <PageHeader title="Evacuation centers" backHref="/map" backLabel="Back to map" />
      {q.loading ? (
        <LoadingState label="Loading centers…" />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <EmptyState icon={Tent} title="No evacuation centers listed yet" />
      ) : (
        <>
          <ul className="space-y-3">
            {byAvailability(q.data).map((c) => (
              <li key={c.id}>
                <CenterCard center={c} />
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">Updated by your barangay and City Operations.</p>
        </>
      )}
    </PageLayout>
  );
}
