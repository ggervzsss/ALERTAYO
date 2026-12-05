"use client";

import { PageLayout } from "@/components/layout/page";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ChevronUp, Map as MapIcon, Tent, TriangleExclamationPoint } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useLiveQuery } from "@/hooks/use-live-query";
import { isOperations, isStaff } from "@/lib/domain/permissions";
import { AppMap } from "./app-map";

const EC_BADGE = <span className="rounded bg-[#1747c5] px-1 text-[10px] font-bold text-white ring-1 ring-white">EC</span>;
const area = (color: string) => <span className="size-4 rounded-full border" style={{ borderColor: color, backgroundColor: `${color}26` }} />;
const dot = (color: string) => <span className="size-3.5 rounded-full ring-2 ring-white shadow-[0_0_0_1px_rgba(0,0,0,.25)]" style={{ backgroundColor: color }} />;

/**
 * What each map marker means; matches the markers drawn in leaflet-map.tsx.
 * It floats over the map's lower-left corner on frosted glass. On phones it
 * starts folded so the map stays clear; one tap opens it.
 */
function MapLegend({ ops, showMe }: { ops: boolean; showMe: boolean }) {
  const [open, setOpen] = useState(() => typeof window === "undefined" || window.matchMedia("(min-width: 640px)").matches);
  const items: { swatch: React.ReactNode; label: string }[] = [
    { swatch: EC_BADGE, label: "Evacuation center" },
    ...(showMe ? [{ swatch: dot("#2563eb"), label: "You are here (live)" }] : []),
    ...(ops
      ? [
          { swatch: dot("#b91c1c"), label: "Urgent incident" },
          { swatch: dot("#c2410c"), label: "Incident (not urgent)" },
          { swatch: dot("#475a76"), label: "Resolved incident" },
        ]
      : [
          { swatch: area("#b91c1c"), label: "Incident being addressed (approximate area)" },
          { swatch: area("#475a76"), label: "Resolved incident (approximate area)" },
        ]),
  ];
  return (
    <details
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="glass-panel group absolute bottom-3 left-3 z-10 max-w-[min(17rem,calc(100%-5rem))] rounded-xl border text-sm"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 font-semibold [&::-webkit-details-marker]:hidden">
        <MapIcon className="size-4 text-primary" aria-hidden />
        Legend
        <ChevronUp className="ml-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="space-y-2 px-3 pb-3">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2 leading-snug">
            <span className="flex w-6 shrink-0 justify-center" aria-hidden>
              {it.swatch}
            </span>
            {it.label}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function MapScreen() {
  const { backend, persona, hydrated } = useApp();
  const ops = hydrated && isOperations(persona);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  // Desk staff work from a fixed office; everyone else sees where they are.
  const showMe = hydrated && !isStaff(persona);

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
    <PageLayout width="wide">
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
          {tilesFailed ? (
            <Alert tone="caution">
              <TriangleExclamationPoint aria-hidden />
              <AlertTitle>The map could not load</AlertTitle>
              <AlertDescription>
                <p>Map tiles need an internet connection and are not stored for offline use. The evacuation centers list still shows every center with its status and available spaces.</p>
              </AlertDescription>
            </Alert>
          ) : null}
          <div className="relative">
            <AppMap
              className="h-[60vh] min-h-80 w-full overflow-hidden rounded-lg border"
              label="Map of evacuation centers and incidents in San Pedro, Laguna"
              centers={q.data!.centers}
              publicIncidents={ops ? [] : q.data!.publicIncidents}
              staffIncidents={ops ? q.data!.staffIncidents : []}
              incidentHref={ops ? (i) => (persona.role === "responder" ? `/responder/incidents/${i.id}` : `/admin/incidents/${i.id}`) : undefined}
              onTilesFailed={() => setTilesFailed(true)}
              showUserLocation={showMe}
              onUserLocationStatus={(s, message) => setLocationNote(s === "denied" || s === "unavailable" ? (message ?? null) : null)}
            />
            <MapLegend ops={ops} showMe={showMe} />
          </div>
          {locationNote ? (
            <p role="status" className="text-sm text-muted-foreground">
              {locationNote}
            </p>
          ) : null}
          {persona.role === "resident" ? (
            <Link
              href="/centers"
              className="flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 shadow-sm hover:bg-accent"
            >
              <Tent className="size-6 shrink-0 text-primary" aria-hidden />
              <span className="flex-1">
                <span className="block font-semibold">Evacuation centers list</span>
                <span className="block text-sm text-muted-foreground">Status, available spaces and supplies at every center</span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          ) : null}
        </div>
      )}
    </PageLayout>
  );
}
