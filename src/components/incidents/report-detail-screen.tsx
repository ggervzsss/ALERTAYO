"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { HardDrive, Info } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { DeliveryBadge, ResponseBadge, VerificationBadge } from "@/components/common/status-badges";
import { LastUpdated, TimeText } from "@/components/common/timestamp";
import { useDemo } from "@/components/providers/demo-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { useLiveQuery } from "@/hooks/use-live-query";
import { CATEGORY_LABELS } from "@/lib/domain/constants";
import { NotFoundError } from "@/lib/domain/errors";
import { RECEIPT_DISCLAIMER, residentMessage } from "@/lib/domain/resident-wording";
import { PendingPhotoCard, QueuedCard } from "./pending-reports";
import { ReportDetails } from "./report-details";
import { Timeline } from "./timeline";

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { backend, device, persona } = useDemo();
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
        description="It may belong to another demo persona, or the demo data was reset."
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
        <Alert tone={e.delivery === "failed" ? "danger" : "caution"}>
          <HardDrive aria-hidden />
          <AlertTitle>{residentMessage(e)}</AlertTitle>
          <AlertDescription>
            <p>This report exists only in this browser. Staff cannot see it until the demo system receives it.</p>
          </AlertDescription>
        </Alert>
        <QueuedCard entry={e} />
        <Card className="p-4">
          <h2 className="mb-3 font-bold">Your report (saved on this device)</h2>
          <ReportDetails input={e.input} photo={e.input.photo ? { status: "local", dataUrl: e.input.photo.dataUrl, name: e.input.photo.name } : undefined} />
          <p className="mt-3 text-xs text-muted-foreground">
            Created <TimeText iso={e.createdAt} />
          </p>
        </Card>
      </div>
    );
  }

  const { incident: i, events, pendingPhoto } = q.data;
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-base font-bold">{i.referenceNo}</span>
          <DeliveryBadge value="received" />
          <VerificationBadge value={i.verification} />
          <ResponseBadge value={i.response} />
        </div>
        <p className="mt-2 text-lg font-bold">{CATEGORY_LABELS[i.category]}</p>
        <p className="mt-1 font-semibold text-primary">{residentMessage(i)}</p>
        {i.response !== "resolved" ? (
          <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {RECEIPT_DISCLAIMER}
          </p>
        ) : null}
        <LastUpdated iso={i.updatedAt} className="mt-2" />
      </Card>
      {pendingPhoto ? (
        <PendingPhotoCard clientId={pendingPhoto.clientId} name={pendingPhoto.photo.name} error={pendingPhoto.lastError} />
      ) : null}
      <Card className="p-4">
        <h2 className="mb-3 font-bold">Progress timeline</h2>
        <Timeline events={events} audience="resident" />
        <p className="mt-3 text-xs text-muted-foreground">All response actions are simulated for the prototype.</p>
      </Card>
      <Card className="p-4">
        <h2 className="mb-3 font-bold">Your original report</h2>
        <ReportDetails input={i} photo={i.photo} />
        <p className="mt-3 text-xs text-muted-foreground">
          Created on your device <TimeText iso={i.reportedAt} /> · Received <TimeText iso={i.receivedAt} />
        </p>
      </Card>
    </div>
  );
}

export function ReportDetailScreen() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Report details" backHref="/my-reports" backLabel="My reports" />
      <RoleGate roles={["resident"]} stayOnPage title="Choose a resident demo role">
        <Detail />
      </RoleGate>
    </div>
  );
}
