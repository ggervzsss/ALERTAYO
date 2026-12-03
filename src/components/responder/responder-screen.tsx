"use client";

import { Truck } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { IncidentRow } from "@/components/ops/incident-row";
import { useDemo } from "@/components/providers/demo-provider";
import { useLiveQuery } from "@/hooks/use-live-query";

function Assignments() {
  const { backend, persona } = useDemo();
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
        description="Incidents assigned to your team by barangay or city personnel will appear here. Completed cases leave this list."
      />
    );
  }
  return (
    <div className="space-y-6">
      {[
        { title: `Assigned — not started (${toStart.length})`, items: toStart },
        { title: `In progress (${inProgress.length})`, items: inProgress },
      ].map((g) => (
        <section key={g.title}>
          <SectionTitle>{g.title}</SectionTitle>
          {g.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="space-y-2">
              {g.items.map((i) => (
                <li key={i.id}>
                  <IncidentRow incident={i} href={`/responder/incidents/${i.id}`} />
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
  const { persona, hydrated } = useDemo();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="My assignments"
        description={`${hydrated && persona.role === "responder" ? persona.name + " · " : ""}Only incidents assigned to your team are shown. All responses are simulated.`}
      />
      <RoleGate roles={["responder"]} title="For responders">
        <Assignments />
      </RoleGate>
    </div>
  );
}
