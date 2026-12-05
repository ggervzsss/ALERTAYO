import { BadgeCheck, CircleQuestionMark, ShieldExclamationPoint, Siren } from "lucide-react";
import { RESPONSE_LABELS } from "@/lib/domain/constants";
import type { Incident, ResponseState, VerificationState } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const STEPS: ResponseState[] = ["new", "acknowledged", "assigned", "in_progress", "resolved"];

/**
 * Where a case is in the response: New → Acknowledged → Assigned → In progress
 * → Resolved. A track rather than a pill, because the steps are a sequence.
 */
export function ResponseTrack({ value, className }: { value: ResponseState; className?: string }) {
  const step = STEPS.indexOf(value);
  const done = value === "resolved";
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="flex w-16 shrink-0 gap-0.5" aria-hidden>
        {STEPS.map((s, i) => (
          <span key={s} className={cn("h-1.5 flex-1 rounded-full", i <= step ? (done ? "bg-emerald-600" : "bg-primary") : "bg-muted")} />
        ))}
      </span>
      <span className={cn("font-semibold", done ? "text-emerald-800" : "text-primary")}>
        <span className="sr-only">Response: </span>
        {RESPONSE_LABELS[value]}
      </span>
    </span>
  );
}

const VERIFICATION: Record<VerificationState, { icon: typeof BadgeCheck; label: string; className: string }> = {
  unverified: { icon: CircleQuestionMark, label: "Unverified", className: "text-muted-foreground" },
  verified: { icon: BadgeCheck, label: "Verified", className: "text-blue-800" },
  disputed: { icon: ShieldExclamationPoint, label: "Disputed", className: "text-orange-800" },
};

/**
 * Priority, verification and response, always in that order and as plain text:
 * priority only speaks up when it matters (urgent, or not assessed yet).
 */
export function StatusLine({
  incident,
  showVerification = true,
  className,
}: {
  incident: Pick<Incident, "priority" | "verification" | "response">;
  /** Response teams only need to hear about it when a report isn't verified. */
  showVerification?: boolean;
  className?: string;
}) {
  const v = VERIFICATION[incident.verification];
  const VIcon = v.icon;
  const open = incident.response !== "resolved";
  return (
    <p className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-sm", className)}>
      {incident.priority === "urgent" && open ? (
        <span className="inline-flex items-center gap-1 font-bold text-red-800">
          <Siren className="size-4" aria-hidden /> Urgent
        </span>
      ) : incident.priority === "unassessed" && open ? (
        <span className="text-muted-foreground">
          <span className="sr-only">Priority: </span>Not assessed
        </span>
      ) : null}
      {showVerification || incident.verification !== "verified" ? (
        <span className={cn("inline-flex items-center gap-1", v.className)}>
          <VIcon className="size-4" aria-hidden />
          <span className="sr-only">Verification: </span>
          {v.label}
        </span>
      ) : null}
      <ResponseTrack value={incident.response} />
    </p>
  );
}
