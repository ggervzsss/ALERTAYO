import {
  BadgeCheck,
  CircleCheckBig,
  CircleDot,
  CircleQuestionMark,
  Eye,
  Headset,
  Minus,
  ShieldExclamationPoint,
  Siren,
  Smartphone,
  Truck,
  UserCheck,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
  PRIORITY_LABELS,
  RESPONSE_LABELS,
  VERIFICATION_LABELS,
} from "@/lib/domain/constants";
import type {
  Priority,
  ReportSource,
  ResponseState,
  VerificationState,
} from "@/lib/domain/types";

type Spec = { tone: BadgeTone; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> };

const VERIFICATION: Record<VerificationState, Spec> = {
  unverified: { tone: "neutral", icon: CircleQuestionMark },
  verified: { tone: "blue", icon: BadgeCheck },
  disputed: { tone: "orange", icon: ShieldExclamationPoint },
};

const RESPONSE: Record<ResponseState, Spec> = {
  new: { tone: "yellow", icon: CircleDot },
  acknowledged: { tone: "blue", icon: Eye },
  assigned: { tone: "blueSolid", icon: UserCheck },
  in_progress: { tone: "orange", icon: Truck },
  resolved: { tone: "navy", icon: CircleCheckBig },
};

const PRIORITY: Record<Priority, Spec> = {
  unassessed: { tone: "neutral", icon: CircleQuestionMark },
  routine: { tone: "blue", icon: Minus },
  urgent: { tone: "redSolid", icon: Siren },
};

function Status({ spec, label, prefix, spin }: { spec: Spec; label: string; prefix?: string; spin?: boolean }) {
  const Icon = spec.icon;
  return (
    <Badge tone={spec.tone}>
      <Icon aria-hidden className={spin ? "animate-spin" : undefined} />
      {prefix ? <span className="sr-only">{prefix}: </span> : null}
      {label}
    </Badge>
  );
}

export function VerificationBadge({ value }: { value: VerificationState }) {
  return <Status spec={VERIFICATION[value]} label={VERIFICATION_LABELS[value]} prefix="Verification" />;
}

export function ResponseBadge({ value }: { value: ResponseState }) {
  return <Status spec={RESPONSE[value]} label={RESPONSE_LABELS[value]} prefix="Response" />;
}

export function PriorityBadge({ value, hideUnassessed }: { value: Priority; hideUnassessed?: boolean }) {
  if (hideUnassessed && value === "unassessed") return null;
  return <Status spec={PRIORITY[value]} label={value === "unassessed" ? "Priority not assessed" : PRIORITY_LABELS[value]} prefix="Priority" />;
}

export function SourceBadge({ source }: { source: ReportSource }) {
  if (source === "assistance_desk") return <Status spec={{ tone: "neutral", icon: Headset }} label="Assistance desk" prefix="Source" />;
  return <Status spec={{ tone: "neutral", icon: Smartphone }} label="Resident app" prefix="Source" />;
}
