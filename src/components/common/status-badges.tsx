import {
  BadgeCheck,
  CircleCheckBig,
  CircleDot,
  CircleQuestionMark,
  Eye,
  HardDrive,
  Headset,
  Inbox,
  Info,
  LoaderCircle,
  Minus,
  OctagonExclamationPoint,
  ShieldExclamationPoint,
  Siren,
  Smartphone,
  TriangleExclamationPoint,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
  ADVISORY_LEVEL_LABELS,
  CENTER_STATUS_LABELS,
  DELIVERY_LABELS,
  PRIORITY_LABELS,
  RESPONSE_LABELS,
  VERIFICATION_LABELS,
} from "@/lib/domain/constants";
import { capacityLevel } from "@/lib/domain/centers";
import type {
  AdvisoryLevel,
  CenterStatus,
  DeliveryState,
  EvacuationCenter,
  Priority,
  ReportSource,
  ResponseState,
  VerificationState,
} from "@/lib/domain/types";

type Spec = { tone: BadgeTone; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> };

const DELIVERY: Record<DeliveryState, Spec> = {
  draft: { tone: "neutral", icon: Smartphone },
  saved_on_device: { tone: "yellow", icon: HardDrive },
  sending: { tone: "blue", icon: LoaderCircle },
  received: { tone: "blue", icon: Inbox },
  failed: { tone: "red", icon: TriangleExclamationPoint },
};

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

const LEVEL: Record<AdvisoryLevel, Spec> = {
  information: { tone: "blue", icon: Info },
  caution: { tone: "yellow", icon: TriangleExclamationPoint },
  warning: { tone: "orange", icon: OctagonExclamationPoint },
  urgent: { tone: "redSolid", icon: Siren },
};

const CENTER: Record<CenterStatus, Spec> = {
  open: { tone: "blue", icon: CircleCheckBig },
  full: { tone: "red", icon: OctagonExclamationPoint },
  standby: { tone: "yellow", icon: CircleDot },
  closed: { tone: "neutral", icon: Minus },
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

export function DeliveryBadge({ value }: { value: DeliveryState }) {
  return <Status spec={DELIVERY[value]} label={DELIVERY_LABELS[value]} prefix="Delivery" spin={value === "sending"} />;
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

export function AdvisoryLevelBadge({ value }: { value: AdvisoryLevel }) {
  return <Status spec={LEVEL[value]} label={ADVISORY_LEVEL_LABELS[value]} prefix="Level" />;
}

export function CenterStatusBadge({ value }: { value: CenterStatus }) {
  return <Status spec={CENTER[value]} label={CENTER_STATUS_LABELS[value]} prefix="Status" />;
}

export function CapacityBadge({ center }: { center: Pick<EvacuationCenter, "capacity" | "occupancy"> }) {
  const level = capacityLevel(center);
  if (level === "full") return <Status spec={{ tone: "redSolid", icon: Users }} label="No spaces left" />;
  if (level === "nearly_full") return <Status spec={{ tone: "orange", icon: Users }} label="Nearly full" />;
  return <Status spec={{ tone: "blue", icon: Users }} label="Spaces available" />;
}

export function SourceBadge({ source }: { source: ReportSource }) {
  if (source === "assistance_desk") return <Status spec={{ tone: "neutral", icon: Headset }} label="Assistance desk" prefix="Source" />;
  return <Status spec={{ tone: "neutral", icon: Smartphone }} label="Resident app" prefix="Source" />;
}
