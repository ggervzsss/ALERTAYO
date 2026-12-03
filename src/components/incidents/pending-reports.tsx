"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, ChevronRight, RotateCcw, Send, Trash } from "lucide-react";
import { toast } from "sonner";
import { DeliveryBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { useApp } from "@/components/providers/app-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLiveQuery } from "@/hooks/use-live-query";
import { CATEGORY_LABELS } from "@/lib/domain/constants";
import { residentMessageForDelivery } from "@/lib/domain/resident-wording";
import type { QueuedSubmission } from "@/lib/domain/types";

export function DiscardQueuedButton({ entry }: { entry: QueuedSubmission }) {
  const { device } = useApp();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-red-800">
          <Trash aria-hidden /> Delete unsent report
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this unsent report?</AlertDialogTitle>
          <AlertDialogDescription>
            It hasn’t been sent yet. Deleting removes it from this phone permanently.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            onClick={async () => {
              await device.discard(entry.clientId);
              toast.success("Unsent report deleted.");
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function QueuedCard({ entry, href }: { entry: QueuedSubmission; href?: string }) {
  const { device } = useApp();
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    const outcome = await device.deliver(entry.clientId);
    setBusy(false);
    if (outcome.status === "received") toast.success(`Report sent. Reference number ${outcome.incident.referenceNo}.`);
    else if (outcome.status === "failed") toast.error(`Still not sent: ${outcome.error}`);
    else if (outcome.status === "waiting_for_connection") toast.info("No connection. The report stays saved on this phone.");
  }
  return (
    <Card className="border-yellow-400 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <DeliveryBadge value={entry.delivery} />
        <span className="text-xs text-muted-foreground">Reference number given after it is received</span>
      </div>
      <p className="mt-2 font-semibold">
        {entry.input.category ? CATEGORY_LABELS[entry.input.category] : "Report"} — {entry.input.locationText}
      </p>
      <p className="mt-1 text-sm">{residentMessageForDelivery(entry.delivery)}</p>
      {entry.input.assistedPersonAlias ? (
        <p className="text-sm text-muted-foreground">For: {entry.input.assistedPersonAlias}</p>
      ) : null}
      <p className="mt-1 text-xs text-muted-foreground">
        Send attempts: {entry.attempts}
        {entry.lastError ? ` · Last error: ${entry.lastError}` : ""}
      </p>
      <LastUpdated iso={entry.updatedAt} className="mt-1" />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={retry} disabled={busy || entry.delivery === "sending"}>
          {entry.delivery === "failed" ? <RotateCcw aria-hidden /> : <Send aria-hidden />}
          {busy || entry.delivery === "sending" ? "Sending…" : entry.delivery === "failed" ? "Retry sending" : "Send now"}
        </Button>
        {href ? (
          <Button asChild size="sm" variant="outline">
            <Link href={href}>
              View <ChevronRight aria-hidden />
            </Link>
          </Button>
        ) : null}
        <DiscardQueuedButton entry={entry} />
      </div>
    </Card>
  );
}

/** Reports and photos waiting on this device for the signed-in account. */
export function PendingReportsPanel({ hrefFor }: { hrefFor?: (clientId: string) => string }) {
  const { device, persona, flushPending, flushing, online } = useApp();
  const q = useLiveQuery(
    async () => {
      const [outbox, photos] = await Promise.all([
        device.listOutbox({ submittedById: persona.id }),
        device.listPendingPhotos({ submittedById: persona.id }),
      ]);
      return { outbox, photos };
    },
    [device, persona.id],
    ["outbox", "incidents"],
  );
  const outbox = q.data?.outbox ?? [];
  const photos = q.data?.photos ?? [];
  if (outbox.length === 0 && photos.length === 0) return null;

  return (
    <section aria-labelledby="pending-title" className="space-y-3 rounded-xl border-2 border-yellow-400 bg-yellow-50/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="pending-title" className="font-bold">
            Waiting to send ({outbox.length + photos.length})
          </h2>
          <p className="text-sm text-muted-foreground">
            Saved on this phone only. They are sent automatically when you’re online.
          </p>
        </div>
        <Button onClick={() => flushPending()} disabled={flushing}>
          <Send aria-hidden /> {flushing ? "Sending…" : "Send now"}
        </Button>
      </div>
      {!online ? <p className="text-sm font-semibold text-orange-900">You’re offline. These will be sent when your connection returns.</p> : null}
      {outbox.map((e) => (
        <QueuedCard key={e.clientId} entry={e} href={hrefFor?.(e.clientId)} />
      ))}
      {photos.map((p) => (
        <PendingPhotoCard key={p.clientId} clientId={p.clientId} name={p.photo.name} error={p.lastError} href={hrefFor?.(p.incidentId)} />
      ))}
    </section>
  );
}

export function PendingPhotoCard({ clientId, name, error, href }: { clientId: string; name: string; error: string | null; href?: string }) {
  const { device } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <Card className="border-orange-300 p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Camera className="size-4 text-orange-700" aria-hidden /> Photo not yet sent: {name}
      </p>
      <p className="text-sm text-muted-foreground">
        The report itself was received. The optional photo is still on this device.{error ? ` Last error: ${error}` : ""}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const r = await device.retryPhoto(clientId);
            setBusy(false);
            if (r.ok) toast.success("Photo sent.");
            else toast.error(`Photo not sent: ${r.error}`);
          }}
        >
          <RotateCcw aria-hidden /> {busy ? "Sending…" : "Retry photo"}
        </Button>
        {href ? (
          <Button asChild size="sm" variant="outline">
            <Link href={href}>View report</Link>
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            await device.discardPhoto(clientId);
            toast.success("Photo removed from this device. The report is unchanged.");
          }}
        >
          <Trash aria-hidden /> Don’t send photo
        </Button>
      </div>
    </Card>
  );
}
