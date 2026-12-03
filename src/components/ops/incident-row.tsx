"use client";

import Link from "next/link";
import { Camera, MapPin, UserCheck } from "lucide-react";
import { PriorityBadge, ResponseBadge, SourceBadge, VerificationBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { Card } from "@/components/ui/card";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import { activeAssignment } from "@/lib/domain/permissions";
import type { Incident } from "@/lib/domain/types";
import { formatManila } from "@/lib/time";
import { cn } from "@/lib/utils";

export function IncidentRow({ incident: i, href }: { incident: Incident; href: string }) {
  const assignment = activeAssignment(i);
  const urgentOpen = i.priority === "urgent" && i.response !== "resolved";
  return (
    <Card className={cn("p-3 sm:p-4", urgentOpen && "border-l-4 border-l-red-700", i.response === "resolved" && "bg-muted/50")}>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href} className="font-mono text-sm font-bold text-primary hover:underline">
          {i.referenceNo}
          <span className="sr-only">: {CATEGORY_LABELS[i.category]}, open details</span>
        </Link>
        <PriorityBadge value={i.priority} />
        <VerificationBadge value={i.verification} />
        <ResponseBadge value={i.response} />
      </div>
      <Link href={href} className="mt-1.5 block font-semibold hover:underline">
        {CATEGORY_LABELS[i.category]} — {i.locationText}
      </Link>
      <p className="line-clamp-2 text-sm text-muted-foreground">{i.description}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3.5" aria-hidden /> {barangayName(i.barangay)}
        </span>
        <SourceBadge source={i.source} />
        {i.needsAssistance ? <span className="font-semibold text-orange-900">Assistance requested</span> : null}
        {i.photo.status !== "none" ? (
          <span className="inline-flex items-center gap-1">
            <Camera className="size-3.5" aria-hidden /> {i.photo.status === "received" ? "Photo" : "Photo pending"}
          </span>
        ) : null}
        {assignment ? (
          <span className="inline-flex items-center gap-1 font-medium text-foreground">
            <UserCheck className="size-3.5" aria-hidden /> {assignment.responderName}
          </span>
        ) : null}
        <span>Received {formatManila(i.receivedAt)}</span>
      </div>
      <LastUpdated iso={i.updatedAt} className="mt-1" />
    </Card>
  );
}
