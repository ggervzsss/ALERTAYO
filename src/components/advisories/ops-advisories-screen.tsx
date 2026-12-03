"use client";

import { useState } from "react";
import { FilePen, Plus } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useDemo } from "@/components/providers/demo-provider";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { canManageAdvisories } from "@/lib/domain/permissions";
import type { Advisory } from "@/lib/domain/types";
import { AdvisoryCard } from "./advisory-card";
import { AdvisoryFormDialog } from "./advisory-form";

function Manage() {
  const { backend, persona } = useDemo();
  const q = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  const [dialog, setDialog] = useState<{ key: number; original?: Advisory } | null>(null);
  const canManage = canManageAdvisories(persona);

  return (
    <div className="space-y-4">
      {canManage ? (
        <Button onClick={() => setDialog({ key: Date.now() })}>
          <Plus aria-hidden /> New demo advisory
        </Button>
      ) : (
        <p className="rounded-lg border bg-card p-3 text-sm">
          Read-only: only city personnel can publish or update demo advisories in this prototype.
        </p>
      )}
      {q.loading ? (
        <LoadingState />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <ul className="space-y-3">
          {q.data!.map((a) => (
            <li key={a.id} className="space-y-2">
              <AdvisoryCard advisory={a} href={`/advisories/${a.id}`} compact={a.status !== "active"} />
              {canManage && a.status === "active" ? (
                <Button variant="outline" size="sm" onClick={() => setDialog({ key: Date.now(), original: a })}>
                  <FilePen aria-hidden /> Issue update or correction
                  <span className="sr-only"> for {a.title}</span>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {dialog ? (
        <AdvisoryFormDialog key={dialog.key} open onOpenChange={(v) => !v && setDialog(null)} original={dialog.original} />
      ) : null}
    </div>
  );
}

export function OpsAdvisoriesScreen() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Manage advisories"
        description="Publish sample advisories for the demo. Corrections are issued as clearly identified updates; original wording is preserved."
      />
      <RoleGate roles={["barangay", "city"]} title="For operations personnel">
        <Manage />
      </RoleGate>
    </div>
  );
}
