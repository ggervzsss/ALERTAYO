import { Suspense } from "react";
import { AdvisoryDetail } from "@/components/advisories/advisory-detail";
import { LoadingState } from "@/components/common/states";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading advisory…" />}>
      <AdvisoryDetail />
    </Suspense>
  );
}
