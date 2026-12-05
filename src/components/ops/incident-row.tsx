"use client";

import Link from "next/link";
import { Camera, ChevronRight, HandHelping, Headset, UserCheck } from "lucide-react";
import { CATEGORY_ICONS } from "@/components/common/category-icon";
import { RelativeTime } from "@/components/common/timestamp";
import { Card } from "@/components/ui/card";
import { barangayName, CATEGORY_LABELS } from "@/lib/domain/constants";
import { activeAssignment } from "@/lib/domain/permissions";
import type { Incident } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { StatusLine } from "./incident-status";

/**
 * One incident in a queue: what and where, one status line, and the few
 * flags that change what staff do next (a team on it, someone needing help,
 * a photo, a desk entry). The whole card opens the case.
 */
export function IncidentRow({
  incident: i,
  href,
  showTeam = true,
}: {
  incident: Incident;
  href: string;
  /** Response teams only see their own cases, so their name adds nothing. */
  showTeam?: boolean;
}) {
  const assignment = activeAssignment(i);
  const resolved = i.response === "resolved";
  const urgentOpen = i.priority === "urgent" && !resolved;
  const Icon = CATEGORY_ICONS[i.category];
  const isNew = i.response === "new";

  return (
    <Card
      className={cn(
        "@container relative p-3 transition-colors hover:bg-accent has-focus-visible:outline-3 has-focus-visible:outline-ring sm:p-4",
        urgentOpen && "border-red-300 bg-red-50/50",
        resolved && "bg-muted/50",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-lg",
            urgentOpen ? "bg-red-100 text-red-800" : resolved ? "bg-muted text-muted-foreground" : "bg-blue-50 text-primary",
          )}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">
            <Link href={href} className="outline-none after:absolute after:inset-0 after:rounded-xl">
              {CATEGORY_LABELS[i.category]}
              <span className="sr-only">, reference {i.referenceNo}</span>
            </Link>
          </h3>
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {i.locationText}, {barangayName(i.barangay)}
          </p>
          <p className="mt-1 hidden text-sm @2xl:line-clamp-1">{i.description}</p>
          <StatusLine incident={i} className="mt-2" />
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono" aria-hidden>
              {i.referenceNo}
            </span>
            <RelativeTime iso={isNew ? i.receivedAt : i.updatedAt} prefix={isNew ? "Received" : "Updated"} />
            {showTeam && assignment ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <UserCheck className="size-3.5" aria-hidden /> {assignment.responderName}
              </span>
            ) : null}
            {i.needsAssistance && !resolved ? (
              <span className="inline-flex items-center gap-1 font-semibold text-orange-900">
                <HandHelping className="size-3.5" aria-hidden /> Needs help
              </span>
            ) : null}
            {i.photo.status !== "none" ? (
              <span className="inline-flex items-center gap-1">
                <Camera className="size-3.5" aria-hidden /> {i.photo.status === "received" ? "Photo" : "Photo pending"}
              </span>
            ) : null}
            {i.source === "assistance_desk" ? (
              <span className="inline-flex items-center gap-1">
                <Headset className="size-3.5" aria-hidden /> Desk
              </span>
            ) : null}
          </p>
        </div>
        <ChevronRight className="mt-2 size-5 shrink-0 text-muted-foreground" aria-hidden />
      </div>
    </Card>
  );
}
