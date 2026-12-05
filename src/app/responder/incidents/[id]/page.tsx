import { Suspense } from "react";
import { PageHeader } from "@/components/common/page-header";
import { LoadingState } from "@/components/common/states";
import { ResponderIncidentScreen } from "@/components/ops/staff-incident-screen";

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Assigned incident" backHref="/responder" backLabel="My assignments" />
      <Suspense fallback={<LoadingState label="Loading incident…" />}>
        <ResponderIncidentScreen />
      </Suspense>
    </div>
  );
}
