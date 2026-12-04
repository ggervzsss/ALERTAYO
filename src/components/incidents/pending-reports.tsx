"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, HardDrive, RotateCcw, Send, Trash, TriangleExclamationPoint } from "lucide-react";
import { toast } from "sonner";
import { CATEGORY_ICONS } from "@/components/common/category-icon";
import { RelativeTime } from "@/components/common/timestamp";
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
import type { QueuedSubmission } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export function DiscardQueuedButton({ entry }: { entry: QueuedSubmission }) {
  const { device } = useApp();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-red-800">
          <Trash aria-hidden /> Delete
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

/** Why a report hasn't been sent, in one line. */
function queuedStatus(entry: QueuedSubmission): { text: string; tone: "wait" | "fail" } {
  if (entry.delivery === "sending") return { text: "Sending…", tone: "wait" };
  if (entry.delivery === "failed") return { text: entry.lastError ? `Not sent: ${entry.lastError}` : "Sending failed", tone: "fail" };
  return { text: "Saved on this phone, not sent yet", tone: "wait" };
}

/** A report still on this phone. With `href`, the card opens it. */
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
  const status = queuedStatus(entry);
  const Icon = entry.input.category ? CATEGORY_ICONS[entry.input.category] : HardDrive;
  const title = entry.input.category ? CATEGORY_LABELS[entry.input.category] : "Report";
  const sending = busy || entry.delivery === "sending";
  return (
    <Card className={cn("relative flex items-start gap-3 p-4", status.tone === "fail" ? "border-red-300" : "border-yellow-400")}>
      <span
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-lg",
          status.tone === "fail" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="leading-snug font-semibold">
          {href ? (
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        <p className="truncate text-sm text-muted-foreground">
          {entry.input.locationText}
          {entry.input.assistedPersonAlias ? `, for ${entry.input.assistedPersonAlias}` : ""}
        </p>
        <p className={cn("mt-1.5 flex items-start gap-1.5 text-sm font-medium", status.tone === "fail" ? "text-red-800" : "text-yellow-900")}>
          {status.tone === "fail" ? (
            <TriangleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <HardDrive className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          {status.text}
        </p>
        {/* Buttons sit above the card's stretched link. */}
        <div className="relative z-10 mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={retry} disabled={sending}>
            {entry.delivery === "failed" ? <RotateCcw aria-hidden /> : <Send aria-hidden />}
            {sending ? "Sending…" : entry.delivery === "failed" ? "Try again" : "Send now"}
          </Button>
          <DiscardQueuedButton entry={entry} />
          <RelativeTime iso={entry.createdAt} prefix="Saved" className="ml-auto text-xs text-muted-foreground" />
        </div>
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
  const total = outbox.length + photos.length;
  if (total === 0) return null;

  return (
    <section aria-labelledby="pending-title" className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="pending-title" className="text-base font-bold sm:text-lg">
            Not sent yet
          </h2>
          <p className="text-sm text-muted-foreground">
            {online ? "They send automatically when the connection allows." : "You’re offline. They send when you’re back online."}
          </p>
        </div>
        {total > 1 && online ? (
          <Button size="sm" variant="outline" onClick={() => flushPending()} disabled={flushing}>
            <Send aria-hidden /> {flushing ? "Sending…" : "Send all"}
          </Button>
        ) : null}
      </div>
      <ul className="space-y-2">
        {outbox.map((e) => (
          <li key={e.clientId}>
            <QueuedCard entry={e} href={hrefFor?.(e.clientId)} />
          </li>
        ))}
        {photos.map((p) => (
          <li key={p.clientId}>
            <PendingPhotoCard clientId={p.clientId} name={p.photo.name} error={p.lastError} href={hrefFor?.(p.incidentId)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PendingPhotoCard({ clientId, name, error, href }: { clientId: string; name: string; error: string | null; href?: string }) {
  const { device } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <Card className="border-orange-300 p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Camera className="size-4 text-orange-700" aria-hidden /> Photo not sent yet
      </p>
      <p className="text-sm text-muted-foreground">
        Your report was received; only the photo is still on this phone.{error ? ` ${error}` : ""}
        <span className="sr-only"> ({name})</span>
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
