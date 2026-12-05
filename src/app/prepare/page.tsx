import type { Metadata } from "next";
import { PageLayout } from "@/components/layout/page";
import { PageHeader } from "@/components/common/page-header";
import { EmergencyHotlines, GuideGrid } from "@/components/prepare/prepare-ui";

export const metadata: Metadata = { title: "Preparedness" };

export default function Page() {
  return (
    <PageLayout className="space-y-6">
      <PageHeader
        title="Preparedness information"
        description="What to do before, during and after a disaster. Always follow instructions from your barangay and the authorities."
      />
      <EmergencyHotlines />
      <section aria-labelledby="guides">
        <h2 id="guides" className="mb-2 text-base font-bold sm:text-lg">
          Guides
        </h2>
        <GuideGrid />
      </section>
    </PageLayout>
  );
}
