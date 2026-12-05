import { Suspense } from "react";
import { PageLayout } from "@/components/layout/page";
import { PageHeader } from "@/components/common/page-header";
import { LoadingState } from "@/components/common/states";
import { StaffIncidentScreen } from "@/components/ops/staff-incident-screen";

export default function Page() {
  return (
    <PageLayout width="wide">
      <PageHeader title="Incident details" backHref="/admin" backLabel="Incident dashboard" />
      <Suspense fallback={<LoadingState label="Loading incident…" />}>
        <StaffIncidentScreen />
      </Suspense>
    </PageLayout>
  );
}
