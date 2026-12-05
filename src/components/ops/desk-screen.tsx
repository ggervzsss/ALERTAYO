"use client";

import { PageLayout } from "@/components/layout/page";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { PendingReportsPanel } from "@/components/incidents/pending-reports";
import { useApp } from "@/components/providers/app-provider";
import { ReportForm } from "@/components/report/report-form";
import { barangayName } from "@/lib/domain/constants";

function Desk() {
  const { persona } = useApp();
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <aside className="space-y-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1">
        <p className="rounded-lg border bg-card p-3 text-sm">
          Entering as <strong>{persona.name}</strong>. The report will be recorded with source{" "}
          <strong>“Assistance desk”</strong> and you as the person who entered it.
          {persona.role === "barangay" ? ` Limited to ${barangayName(persona.barangay)}.` : ""}
        </p>
        <PendingReportsPanel />
      </aside>
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <ReportForm mode="desk" />
      </div>
    </div>
  );
}

export function DeskScreen() {
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Assistance desk"
        description="Create a report on behalf of someone who visits or calls the desk (for example, a person without a phone)."
      />
      <RoleGate roles={["barangay", "city"]}>
        <Desk />
      </RoleGate>
    </PageLayout>
  );
}
