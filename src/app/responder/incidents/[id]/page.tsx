import { Suspense } from "react";
import { PageLayout } from "@/components/layout/page";
import { PageHeader } from "@/components/common/page-header";
import { LoadingState } from "@/components/common/states";
import { ResponderIncidentScreen } from "@/components/ops/staff-incident-screen";

export default function Page() {
  return (
    <PageLayout>
      <PageHeader title="Assigned incident" backHref="/responder" backLabel="My assignments" />
      <Suspense fallback={<LoadingState label="Loading incident…" />}>
        <ResponderIncidentScreen />
      </Suspense>
    </PageLayout>
  );
}
