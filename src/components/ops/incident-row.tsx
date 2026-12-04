"use client";

import Link from "next/link";
import { Camera, HandHelping, MapPin, UserCheck } from "lucide-react";
import { PriorityBadge, ResponseBadge, SourceBadge, VerificationBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { Card } from "@/components/ui/card";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import { activeAssignment } from "@/lib/domain/permissions";
import type { Incident } from "@/lib/domain/types";
import { formatManila } from "@/lib/time";
import { cn } from "@/lib/utils";

/**
 * One incident in a queue. The row sizes itself to its own width (container
 * queries), not the window: narrow, everything stacks; wide, the report sits on
 * the left and where / who / when line up in a right-hand column, so a long
 * queue scans like a table without empty space in the middle of each row.
 */
export function IncidentRow({ incident: i, href }: { incident: Incident; href: string }) {
  const assignment = activeAssignment(i);
  const urgentOpen = i.priority === "urgent" && i.response !== "resolved";
  const hasFlags = i.needsAssistance || i.photo.status !== "none" || assignment;
  return (
    <Card
      className={cn(
        "@container p-3 transition-colors hover:border-primary/40 sm:p-4",
        urgentOpen && "border-red-300 bg-red-50/50 hover:border-red-400",
        i.response === "resolved" && "bg-muted/50",
      )}
    >
      <div className="grid gap-x-6 gap-y-2 @3xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={href} className="font-mono text-sm font-bold text-primary hover:underline">
              {i.referenceNo}
              <span className="sr-only">: {CATEGORY_LABELS[i.category]}, open details</span>
            </Link>
            <PriorityBadge value={i.priority} />
            <VerificationBadge value={i.verification} />
            <ResponseBadge value={i.response} />
          </div>
          <Link href={href} className="mt-1.5 block font-semibold text-pretty hover:underline">
            {CATEGORY_LABELS[i.category]} — {i.locationText}
          </Link>
          <p className="line-clamp-2 max-w-[75ch] text-sm text-muted-foreground">{i.description}</p>
        </div>

        <div className="flex flex-col gap-1 text-xs text-muted-foreground @3xl:border-l @3xl:pl-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <MapPin className="size-3.5" aria-hidden /> {barangayName(i.barangay)}
            </span>
            <SourceBadge source={i.source} />
          </div>
          {hasFlags ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {assignment ? (
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <UserCheck className="size-3.5" aria-hidden /> {assignment.responderName}
                </span>
              ) : null}
              {i.needsAssistance ? (
                <span className="inline-flex items-center gap-1 font-semibold text-orange-900">
                  <HandHelping className="size-3.5" aria-hidden /> Assistance requested
                </span>
              ) : null}
              {i.photo.status !== "none" ? (
                <span className="inline-flex items-center gap-1">
                  <Camera className="size-3.5" aria-hidden /> {i.photo.status === "received" ? "Photo" : "Photo pending"}
                </span>
              ) : null}
            </div>
          ) : null}
          <span>Received {formatManila(i.receivedAt)}</span>
          <LastUpdated iso={i.updatedAt} />
        </div>
      </div>
    </Card>
  );
}
