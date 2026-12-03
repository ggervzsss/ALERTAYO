"use client";

import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ReportForm } from "./report-form";

export function ReportScreen() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Report an incident"
        description="A short guided form. Your entries are saved on this device as you go."
      />
      <RoleGate
        roles={["resident"]}
        stayOnPage
        title="Choose a resident demo role to report"
        reason="Reporting requires the Resident demo role, so each report stays linked to its resident. Staff can enter reports for others at the assistance desk."
      >
        <ReportForm mode="resident" />
      </RoleGate>
    </div>
  );
}
