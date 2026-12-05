"use client";

import { PageLayout } from "@/components/layout/page";
import { Truck } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { IncidentRow } from "@/components/ops/incident-row";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";

function Assignments() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listIncidents(persona, { sort: "urgent_first" }), [backend, persona], ["incidents"]);
  if (q.loading) return <LoadingState label="Loading assignments…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  const list = q.data ?? [];
  const toStart = list.filter((i) => i.response === "assigned");
  const inProgress = list.filter((i) => i.response === "in_progress");
  if (list.length === 0) {
    return (
      <EmptyState
        icon={Truck}
        title="No active assignments"
        description="New cases from barangay or city operations appear here. Completed ones leave the list."
      />
    );
  }
  return (
    <div className="space-y-6">
      {[
        { id: "g-todo", title: "Not started", items: toStart, empty: "Nothing waiting to start." },
        { id: "g-going", title: "In progress", items: inProgress, empty: "Nothing in progress." },
      ].map((g) => (
        <section key={g.id} aria-labelledby={g.id}>
          <h2 id={g.id} className="mb-2 flex items-baseline gap-2 text-base font-bold">
            {g.title} <span className="text-sm font-semibold text-muted-foreground tabular-nums">{g.items.length}</span>
          </h2>
          {g.items.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">{g.empty}</p>
          ) : (
            <ul className="space-y-2">
              {g.items.map((i) => (
                <li key={i.id}>
                  <IncidentRow incident={i} href={`/responder/incidents/${i.id}`} showTeam={false} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function ResponderScreen() {
  return (
    <PageLayout>
      <PageHeader
        title="My assignments"
        description="Cases assigned to your team. New ones appear here automatically."
      />
      <RoleGate roles={["responder"]}>
        <Assignments />
      </RoleGate>
    </PageLayout>
  );
}
