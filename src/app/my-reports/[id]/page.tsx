import { Suspense } from "react";
import { LoadingState } from "@/components/common/states";
import { ReportDetailScreen } from "@/components/incidents/report-detail-screen";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading report…" />}>
      <ReportDetailScreen />
    </Suspense>
  );
}
