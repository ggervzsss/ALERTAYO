"use client";

import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { PendingReportsPanel } from "@/components/incidents/pending-reports";
import { useDemo } from "@/components/providers/demo-provider";
import { ReportForm } from "@/components/report/report-form";
import { barangayName } from "@/lib/domain/constants";

function Desk() {
  const { persona } = useDemo();
  return (
    <div className="space-y-6">
      <p className="rounded-lg border bg-card p-3 text-sm">
        Entering as <strong>{persona.name}</strong>. The report will be recorded with source{" "}
        <strong>“Assistance desk”</strong> and your demo persona as the person who entered it.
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
        backHref="/ops"
        backLabel="Incident inbox"
      />
      <RoleGate roles={["barangay", "city"]} stayOnPage title="For operations personnel">
        <Desk />
      </RoleGate>
    </div>
  );
}
