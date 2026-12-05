"use client";

import { PageLayout } from "@/components/layout/page";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ReportForm } from "./report-form";

export function ReportScreen() {
  return (
    <PageLayout>
      <PageHeader
        title="Report an incident"
        description="Tell us what is happening. Your entries are saved on this phone as you go, even without signal."
      />
      <RoleGate roles={["resident"]}>
        <ReportForm mode="resident" />
      </RoleGate>
    </PageLayout>
  );
}
