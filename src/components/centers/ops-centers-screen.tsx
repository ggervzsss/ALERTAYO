"use client";

import { PageLayout } from "@/components/layout/page";
import { useState } from "react";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName } from "@/lib/domain/constants";
import { canManageCenter } from "@/lib/domain/permissions";
import type { EvacuationCenter } from "@/lib/domain/types";
import { CenterCard } from "./center-card";
import { CenterEditDialog } from "./center-edit-dialog";

function Manage() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listCenters(), [backend], ["centers"]);
  const [editing, setEditing] = useState<EvacuationCenter | null>(null);
  if (q.loading) return <LoadingState />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  const all = q.data!;
  const mine = all.filter((c) => canManageCenter(persona, c));
  const others = all.filter((c) => !canManageCenter(persona, c));
  const update = (c: EvacuationCenter) => (
    <Button variant="outline" size="sm" className="min-h-10" onClick={() => setEditing(c)}>
      <Pencil aria-hidden /> Update<span className="sr-only"> occupancy and supplies for {c.name}</span>
    </Button>
  );

  return (
    <div className="@container space-y-8">
      {persona.role === "barangay" ? (
        <>
          <CenterGroup id="c-mine" title={`In ${barangayName(persona.barangay)}`} hint="You keep these up to date." centers={mine} action={update} empty="No evacuation center is listed in your barangay." />
          <CenterGroup id="c-others" title="Other barangays" hint="For reference. Their barangay or City Operations updates them." centers={others} />
        </>
      ) : (
        <CenterList centers={mine} action={update} />
      )}
      {editing ? <CenterEditDialog key={editing.id} center={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function CenterList({ centers, action }: { centers: EvacuationCenter[]; action?: (c: EvacuationCenter) => React.ReactNode }) {
  return (
    <ul className="grid items-start gap-4 @3xl:grid-cols-2">
      {centers.map((c) => (
        <li key={c.id}>
          <CenterCard center={c} action={action?.(c)} />
        </li>
      ))}
    </ul>
  );
}

function CenterGroup({
  id,
  title,
  hint,
  centers,
  action,
  empty,
}: {
  id: string;
  title: string;
  hint: string;
  centers: EvacuationCenter[];
  action?: (c: EvacuationCenter) => React.ReactNode;
  empty?: string;
}) {
  if (centers.length === 0 && !empty) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="flex items-baseline gap-2 text-base font-bold">
        {title} <span className="text-sm font-semibold text-muted-foreground tabular-nums">{centers.length}</span>
      </h2>
      <p className="mb-2 text-sm text-muted-foreground">{hint}</p>
      {centers.length ? <CenterList centers={centers} action={action} /> : <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}

export function OpsCentersScreen() {
  return (
    <PageLayout width="wide">
      <PageHeader title="Evacuation centers" description="Keep occupancy, status, supplies and needs up to date. Residents see changes immediately." />
      <RoleGate roles={["barangay", "city"]}>
        <Manage />
      </RoleGate>
    </PageLayout>
  );
}
