"use client";

import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ReportForm } from "./report-form";

export function ReportScreen() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Report an incident"
        description="Tell us what is happening. Your entries are saved on this phone as you go, even without signal."
      />
      <RoleGate roles={["resident"]}>
        <ReportForm mode="resident" />
      </RoleGate>
    </div>
  );
}
