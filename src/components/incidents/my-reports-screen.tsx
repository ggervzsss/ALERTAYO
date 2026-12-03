"use client";

import Link from "next/link";
import { ChevronRight, ClipboardList, FilePlus2 } from "lucide-react";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { DeliveryBadge, ResponseBadge, VerificationBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { useDemo } from "@/components/providers/demo-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import { residentMessageForResponse } from "@/lib/domain/resident-wording";
import { PendingReportsPanel } from "./pending-reports";

function SentReports() {
  const { backend, persona } = useDemo();
  const q = useLiveQuery(() => backend.listIncidents(persona, { sort: "updated_desc" }), [backend, persona], ["incidents"]);
  if (q.loading) return <LoadingState label="Loading your reports…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data?.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No reports received yet"
        description="Reports you send will appear here with their delivery, verification and response status."
        action={
          <Button asChild>
            <Link href="/report">
              <FilePlus2 aria-hidden /> Report an incident
            </Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="space-y-3">
      {q.data.map((i) => (
        <li key={i.id}>
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold">{i.referenceNo}</span>
              <DeliveryBadge value="received" />
              <VerificationBadge value={i.verification} />
              <ResponseBadge value={i.response} />
            </div>
            <p className="mt-2 font-semibold">
              {CATEGORY_LABELS[i.category]} — {i.locationText}
            </p>
            <p className="text-sm text-muted-foreground">{barangayName(i.barangay)}</p>
            <p className="mt-1 text-sm">{residentMessageForResponse(i.response)}</p>
            <LastUpdated iso={i.updatedAt} className="mt-1" />
            <Link
              href={`/my-reports/${i.id}`}
              className="mt-2 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              View details and timeline <ChevronRight className="size-4" aria-hidden />
              <span className="sr-only">for {i.referenceNo}</span>
            </Link>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export function MyReportsScreen() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="My reports"
        description="Only reports created by your demo resident persona are shown."
        actions={
          <Button asChild>
            <Link href="/report">
              <FilePlus2 aria-hidden /> New report
            </Link>
          </Button>
        }
      />
      <RoleGate roles={["resident"]} stayOnPage title="Choose a resident demo role" reason="Report history is personal. Choose a resident demo persona to see their reports.">
        <div className="space-y-6">
          <PendingReportsPanel hrefFor={(id) => `/my-reports/${id}`} />
          <section>
            <SectionTitle>Sent reports</SectionTitle>
            <SentReports />
          </section>
        </div>
      </RoleGate>
    </div>
  );
}
