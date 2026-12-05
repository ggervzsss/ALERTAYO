"use client";

import { PageLayout } from "@/components/layout/page";
import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { useLiveQuery } from "@/hooks/use-live-query";
import { canManageAdvisories } from "@/lib/domain/permissions";
import type { Advisory } from "@/lib/domain/types";
import { AdvisoryCard } from "./advisory-card";
import { AdvisoryFormDialog } from "./advisory-form";

function AdvisoryLists({ advisories }: { advisories: Advisory[] }) {
  const current = advisories.filter((a) => a.status === "active");
  const earlier = advisories.filter((a) => a.status !== "active");
  return (
    <>
      <section aria-labelledby="adv-current">
        <h2 id="adv-current" className="mb-2 flex items-baseline gap-2 text-base font-bold">
          Current <span className="text-sm font-semibold text-muted-foreground tabular-nums">{current.length}</span>
        </h2>
        {current.length ? (
          <ul className="grid items-start gap-4 @3xl:grid-cols-2">
            {current.map((a) => (
              <li key={a.id}>
                <AdvisoryCard advisory={a} href={`/advisories/${a.id}`} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">No advisory is in effect.</p>
        )}
      </section>
      {earlier.length ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-bold [&::-webkit-details-marker]:hidden">
            Earlier versions <span className="text-sm font-semibold text-muted-foreground tabular-nums">{earlier.length}</span>
            <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="mb-2 text-sm text-muted-foreground">Replaced by an update. Kept for the record; residents don’t see them.</p>
          <ul className="grid items-start gap-4 @3xl:grid-cols-2">
            {earlier.map((a) => (
              <li key={a.id}>
                <AdvisoryCard advisory={a} href={`/advisories/${a.id}`} compact />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}

function Manage() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  const [dialog, setDialog] = useState<number | null>(null);
  const canManage = canManageAdvisories(persona);

  return (
    <div className="@container space-y-5">
      {canManage ? (
        <Button onClick={() => setDialog(Date.now())}>
          <Plus aria-hidden /> New advisory
        </Button>
      ) : (
        <p className="rounded-lg border bg-card p-3 text-sm">
          Advisories are published by City Operations. Barangay accounts can view them here.
        </p>
      )}
      {q.loading ? (
        <LoadingState />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <AdvisoryLists advisories={q.data!} />
      )}
      {dialog ? (
        <AdvisoryFormDialog key={dialog} open onOpenChange={(v) => !v && setDialog(null)} />
      ) : null}
    </div>
  );
}

export function OpsAdvisoriesScreen() {
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Manage advisories"
        description="Publish advisories to residents. To correct one, open it and issue an update; the original wording is kept."
      />
      <RoleGate roles={["barangay", "city"]}>
        <Manage />
      </RoleGate>
    </PageLayout>
  );
}
