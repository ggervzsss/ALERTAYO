"use client";

import {
  BadgeCheck,
  Camera,
  CircleCheckBig,
  Eye,
  Inbox,
  Lock,
  MessageSquare,
  Siren,
  Truck,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { RelativeTime, TimeText } from "@/components/common/timestamp";
import { ROLE_LABELS } from "@/lib/domain/constants";
import type { IncidentEvent, IncidentEventType } from "@/lib/domain/types";
import { describeEvent } from "@/lib/domain/workflow";
import { cn } from "@/lib/utils";

const ICONS: Record<IncidentEventType, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  received: Inbox,
  photo_received: Camera,
  acknowledged: Eye,
  verification_changed: BadgeCheck,
  priority_changed: Siren,
  assigned: UserCheck,
  progress: Truck,
  note: MessageSquare,
  resolved: CircleCheckBig,
};

/** Append-only activity timeline, oldest first. */
export function Timeline({ events, audience }: { events: IncidentEvent[]; audience: "resident" | "staff" }) {
  if (events.length === 0) return <p className="text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ol className="relative space-y-4 border-l-2 border-border pl-5">
      {events.map((e) => {
        const Icon = ICONS[e.type];
        const internal = e.visibility === "internal";
        return (
          <li key={e.id} className="relative">
            <span
              className={cn(
                "absolute top-0 -left-8.25 flex size-7 items-center justify-center rounded-full border-2 bg-card",
                e.type === "resolved" ? "border-[#0b1f3a]" : internal ? "border-slate-400" : "border-primary",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{describeEvent(e, audience)}</p>
              {audience === "staff" ? (
                internal ? (
                  <Badge tone="neutral">
                    <Lock aria-hidden /> Internal — staff and responders only
                  </Badge>
                ) : (
                  <Badge tone="blue">
                    <Eye aria-hidden /> Visible to resident
                  </Badge>
                )
              ) : null}
            </div>
            {audience === "staff" ? (
              <p className="text-xs text-muted-foreground">
                {`${e.actorName} · ${ROLE_LABELS[e.actorRole]}`} · <TimeText iso={e.at} />
              </p>
            ) : (
              <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                <span>{e.actorName}</span>
                <RelativeTime iso={e.at} />
              </p>
            )}
            {e.type === "received" && e.data.source === "assistance_desk" ? (
              <p className="mt-1 text-sm">Entered at the assistance desk.</p>
            ) : null}
            {e.note ? <p className="mt-1 rounded-md bg-muted p-2 text-sm whitespace-pre-wrap">{e.note}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}
