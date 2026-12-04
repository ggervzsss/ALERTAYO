"use client";

import { useState } from "react";
import { TriangleExclamationPoint } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useLiveQuery } from "@/hooks/use-live-query";
import { isOperations } from "@/lib/domain/permissions";
import { AppMap } from "./app-map";

function LayerToggle({ id, label, checked, onChange, swatch }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; swatch: React.ReactNode }) {
  return (
    <label htmlFor={id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[var(--primary)]" />
      {swatch}
      {label}
    </label>
  );
}

export function MapScreen() {
  const { backend, persona, hydrated } = useApp();
  const ops = hydrated && isOperations(persona);
  const [layers, setLayers] = useState({ centers: true, incidents: true });
  const [tilesFailed, setTilesFailed] = useState(false);

  const q = useLiveQuery(
    async () => {
      const [centers, publicIncidents, staffIncidents] = await Promise.all([
        backend.listCenters(),
        backend.listPublicIncidents(),
        isOperations(persona) ? backend.listIncidents(persona) : Promise.resolve([]),
      ]);
      return { centers, publicIncidents, staffIncidents };
    },
    [backend, persona],
    ["centers", "incidents"],
  );

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Map"
        description={
          ops
            ? "Evacuation centers and the incidents you handle, with their reported locations."
            : "Evacuation centers and verified incidents in San Pedro, Laguna."
        }
      />
      {q.loading ? (
        <LoadingState label="Loading map data…" rows={2} />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <div className="space-y-3">
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Map layers</legend>
            <LayerToggle id="l-centers" label="Evacuation centers" checked={layers.centers} onChange={(v) => setLayers((l) => ({ ...l, centers: v }))} swatch={<span className="rounded bg-[#1747c5] px-1 text-[10px] font-bold text-white">EC</span>} />
            <LayerToggle
              id="l-incidents"
              label={ops ? "Incidents you can access" : "Verified incidents (approximate areas)"}
              checked={layers.incidents}
              onChange={(v) => setLayers((l) => ({ ...l, incidents: v }))}
              swatch={<span className="size-3 rounded-full bg-red-700" />}
            />
          </fieldset>
          {tilesFailed ? (
            <Alert tone="caution">
              <TriangleExclamationPoint aria-hidden />
              <AlertTitle>The map could not load</AlertTitle>
              <AlertDescription>
                <p>Map tiles need an internet connection and are not stored for offline use. The Centers tab still lists every evacuation center.</p>
              </AlertDescription>
            </Alert>
          ) : null}
          <AppMap
            className="h-[60vh] min-h-80 w-full overflow-hidden rounded-lg border"
            label="Map of evacuation centers and incidents in San Pedro, Laguna"
            centers={layers.centers ? q.data!.centers : []}
            publicIncidents={layers.incidents && !ops ? q.data!.publicIncidents : []}
            staffIncidents={layers.incidents && ops ? q.data!.staffIncidents : []}
            incidentHref={ops ? (i) => (persona.role === "responder" ? `/responder/incidents/${i.id}` : `/admin/incidents/${i.id}`) : undefined}
            onTilesFailed={() => setTilesFailed(true)}
          />
          <p className="text-xs text-muted-foreground">
            {ops
              ? "Pins show reported locations for incidents you can access."
              : "Verified incidents are shown as approximate areas only, without personal details."}{" "}
            Map data © OpenStreetMap contributors. Tiles load from the internet and are not saved for offline use.
          </p>
        </div>
      )}
    </div>
  );
}
