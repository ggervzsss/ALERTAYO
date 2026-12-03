import { Suspense } from "react";
import { PageHeader } from "@/components/common/page-header";
import { LoadingState } from "@/components/common/states";
import { StaffIncidentScreen } from "@/components/ops/staff-incident-screen";

export default function Page() {
  return (
    <div>
      <PageHeader title="Incident details" backHref="/admin" backLabel="Incident inbox" />
      <Suspense fallback={<LoadingState label="Loading incident…" />}>
        <StaffIncidentScreen />
      </Suspense>
    </div>
  );
}
