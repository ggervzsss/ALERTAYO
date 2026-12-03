"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useDemo } from "@/components/providers/demo-provider";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { canManageCenters } from "@/lib/domain/permissions";
import type { EvacuationCenter } from "@/lib/domain/types";
import { CenterCard } from "./center-card";
import { CenterEditDialog } from "./center-edit-dialog";

function Manage() {
  const { backend, persona } = useDemo();
  const q = useLiveQuery(() => backend.listCenters(), [backend], ["centers"]);
  const [editing, setEditing] = useState<EvacuationCenter | null>(null);
  const canManage = canManageCenters(persona);
  if (q.loading) return <LoadingState />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  return (
    <div className="space-y-4">
      {!canManage ? (
        <p className="rounded-lg border bg-card p-3 text-sm">Read-only: only city personnel can update center information in this prototype.</p>
      ) : null}
      <ul className="space-y-3">
        {q.data!.map((c) => (
          <li key={c.id} className="space-y-2">
            <CenterCard center={c} />
            {canManage ? (
              <Button variant="outline" size="sm" onClick={() => setEditing(c)}>
                <Pencil aria-hidden /> Update occupancy and supplies<span className="sr-only"> for {c.name}</span>
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {editing ? <CenterEditDialog key={editing.id} center={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

export function OpsCentersScreen() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Evacuation centers" description="Fictional demo facilities. Update simulated occupancy, status, supplies and needs." />
      <RoleGate roles={["barangay", "city"]} title="For operations personnel">
        <Manage />
      </RoleGate>
    </div>
  );
}
