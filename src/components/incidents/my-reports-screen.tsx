"use client";

import { PageLayout } from "@/components/layout/page";
import Link from "next/link";
import { ChevronRight, ClipboardList, FilePlus2 } from "lucide-react";
import { CATEGORY_ICONS } from "@/components/common/category-icon";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { RelativeTime } from "@/components/common/timestamp";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import type { Incident } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { PendingReportsPanel } from "./pending-reports";
import { ReportProgress } from "./report-progress";

/** One sent report: what, where, and how far along it is. The whole card opens it. */
function ReportItem({ incident: i }: { incident: Incident }) {
  const Icon = CATEGORY_ICONS[i.category];
  const resolved = i.response === "resolved";
  return (
    <Card className="relative flex items-start gap-3 p-4 transition-colors hover:bg-accent has-focus-visible:outline-3 has-focus-visible:outline-ring">
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-lg",
          resolved ? "bg-muted text-muted-foreground" : "bg-blue-50 text-primary",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 truncate leading-snug font-semibold">
            <Link href={`/my-reports/${i.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
              {CATEGORY_LABELS[i.category]}
              <span className="sr-only">, reference {i.referenceNo}</span>
            </Link>
          </h3>
          <RelativeTime iso={i.updatedAt} className="shrink-0 text-xs text-muted-foreground" />
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {i.locationText}, {barangayName(i.barangay)}
        </p>
        <div className="mt-2">
          <ReportProgress response={i.response} />
        </div>
      </div>
      <ChevronRight className="mt-2.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Card>
  );
}

function SentReports() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listIncidents(persona, { sort: "updated_desc" }), [backend, persona], ["incidents"]);
  if (q.loading) return <LoadingState label="Loading your reports…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data?.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="No reports yet"
        description="Reports you send appear here so you can follow their progress."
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
    <ul className="space-y-2">
      {q.data.map((i) => (
        <li key={i.id}>
          <ReportItem incident={i} />
        </li>
      ))}
    </ul>
  );
}

export function MyReportsScreen() {
  return (
    <PageLayout>
      <PageHeader title="My reports" />
      <RoleGate roles={["resident"]}>
        <div className="space-y-6">
          <PendingReportsPanel hrefFor={(id) => `/my-reports/${id}`} />
          <section>
            <SectionTitle>Sent</SectionTitle>
            <SentReports />
          </section>
        </div>
      </RoleGate>
    </PageLayout>
  );
}
