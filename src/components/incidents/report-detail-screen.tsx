"use client";

import { PageLayout } from "@/components/layout/page";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { CATEGORY_ICONS } from "@/components/common/category-icon";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { RelativeTime, TimeText } from "@/components/common/timestamp";
import { useApp } from "@/components/providers/app-provider";
import { Card } from "@/components/ui/card";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import { NotFoundError } from "@/lib/domain/errors";
import { RECEIPT_DISCLAIMER, residentMessage } from "@/lib/domain/resident-wording";
import { PendingPhotoCard, QueuedCard } from "./pending-reports";
import { ReportDetails } from "./report-details";
import { ReportProgress } from "./report-progress";
import { Timeline } from "./timeline";

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { backend, device, persona } = useApp();
  const q = useLiveQuery(
    async () => {
      // 1. A report still waiting on this device?
      const queued = await device.getQueued(id);
      if (queued && queued.submittedById === persona.id) return { kind: "queued" as const, queued };
      // 2. A received incident (by incident ID, or by the client ID used before it was received).
      let incidentId = id;
      if (id.startsWith("sub_")) {
        const found = await backend.findIncidentByClientId(persona, id);
        if (!found) return { kind: "missing" as const };
        incidentId = found.id;
      }
      try {
        const detail = await backend.getIncident(persona, incidentId);
        const photos = await device.listPendingPhotos({ submittedById: persona.id });
        const pendingPhoto = photos.find((p) => p.incidentId === detail.incident.id) ?? null;
        return { kind: "incident" as const, ...detail, pendingPhoto };
      } catch (err) {
        if (err instanceof NotFoundError) return { kind: "missing" as const };
        throw err;
      }
    },
    [backend, device, persona, id],
    ["incidents", "outbox"],
  );

  if (q.loading) return <LoadingState label="Loading report…" />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!q.data || q.data.kind === "missing") {
    return (
      <EmptyState
        title="Report not found"
        description="It may have been sent from another account, or the link is incorrect."
        action={
          <Link href="/my-reports" className="font-semibold text-primary underline">
            Back to my reports
          </Link>
        }
      />
    );
  }

  if (q.data.kind === "queued") {
    const e = q.data.queued;
    return (
      <div className="space-y-4">
        <QueuedCard entry={e} />
        <YourReport>
          <ReportDetails input={e.input} photo={e.input.photo ? { status: "local", dataUrl: e.input.photo.dataUrl, name: e.input.photo.name } : undefined} />
        </YourReport>
      </div>
    );
  }

  const { incident: i, events, pendingPhoto } = q.data;
  const Icon = CATEGORY_ICONS[i.category];
  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-primary">
            <Icon className="size-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg leading-snug font-bold">{CATEGORY_LABELS[i.category]}</h2>
            <p className="text-sm text-muted-foreground">
              {i.locationText}, {barangayName(i.barangay)}
            </p>
          </div>
        </div>
        <ReportProgress response={i.response} variant="full" />
        <div className="space-y-1">
          <p className="font-semibold">{residentMessage(i)}</p>
          {i.response === "new" ? <p className="text-sm text-muted-foreground">{RECEIPT_DISCLAIMER}</p> : null}
        </div>
        <p className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
          <span>
            Reference <span className="font-semibold text-foreground tabular-nums">{i.referenceNo}</span>
          </span>
          <RelativeTime iso={i.updatedAt} prefix="Updated" />
        </p>
      </Card>
      {pendingPhoto ? (
        <PendingPhotoCard clientId={pendingPhoto.clientId} name={pendingPhoto.photo.name} error={pendingPhoto.lastError} />
      ) : null}
      <section aria-labelledby="updates" className="px-1">
        <h2 id="updates" className="mb-3 text-base font-bold">
          Updates
        </h2>
        <Timeline events={events} audience="resident" />
      </section>
      <YourReport>
        <ReportDetails input={i} photo={i.photo} />
        <p className="mt-3 text-xs text-muted-foreground">
          Sent <TimeText iso={i.reportedAt} />
        </p>
      </YourReport>
    </div>
  );
}

/** The original report, folded away: the status above is what people come for. */
function YourReport({ children }: { children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border bg-card shadow-sm">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 font-semibold [&::-webkit-details-marker]:hidden">
        What you reported
        <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t p-4">{children}</div>
    </details>
  );
}

export function ReportDetailScreen() {
  return (
    <PageLayout>
      <PageHeader title="Report" backHref="/my-reports" backLabel="My reports" />
      <RoleGate roles={["resident"]}>
        <Detail />
      </RoleGate>
    </PageLayout>
  );
}
