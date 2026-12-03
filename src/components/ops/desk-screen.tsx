"use client";

import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { PendingReportsPanel } from "@/components/incidents/pending-reports";
import { useApp } from "@/components/providers/app-provider";
import { ReportForm } from "@/components/report/report-form";
import { barangayName } from "@/lib/domain/constants";

function Desk() {
  const { persona } = useApp();
  return (
    <div className="space-y-6">
      <p className="rounded-lg border bg-card p-3 text-sm">
        Entering as <strong>{persona.name}</strong>. The report will be recorded with source{" "}
        <strong>“Assistance desk”</strong> and you as the person who entered it.
        {persona.role === "barangay" ? ` Limited to ${barangayName(persona.barangay)}.` : ""}
      </p>
      <PendingReportsPanel />
      <ReportForm mode="desk" />
    </div>
  );
}

export function DeskScreen() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Assistance desk"
        description="Create a report on behalf of someone who visits or calls the desk (for example, a person without a phone)."
        backHref="/admin"
        backLabel="Dashboard"
      />
      <RoleGate roles={["barangay", "city"]}>
        <Desk />
      </RoleGate>
    </div>
  );
}
