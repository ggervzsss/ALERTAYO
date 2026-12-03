"use client";

import Link from "next/link";
import { Map as MapIcon, Tent } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { CenterCard } from "./center-card";

export function CentersScreen() {
  const { backend } = useApp();
  const q = useLiveQuery(() => backend.listCenters(), [backend], ["centers"]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Evacuation centers"
        description="Status, available spaces and supplies at evacuation centers in San Pedro. Updated by barangay and city operations."
        actions={
          <Button asChild variant="outline">
            <Link href="/map">
              <MapIcon aria-hidden /> View on map
            </Link>
          </Button>
        }
      />
      {q.loading ? (
        <LoadingState label="Loading centers…" />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : !q.data?.length ? (
        <EmptyState icon={Tent} title="No evacuation centers listed yet" />
      ) : (
        <div className="space-y-3">
          {q.data.map((c) => (
            <CenterCard key={c.id} center={c} />
          ))}
        </div>
      )}
    </div>
  );
}
