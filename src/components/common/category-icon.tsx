import { CircleEllipsis, Construction, Droplets, HandHelping, TrafficCone } from "lucide-react";
import type { IncidentCategory } from "@/lib/domain/types";

export const CATEGORY_ICONS: Record<IncidentCategory, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  flooding: Droplets,
  blocked_road: TrafficCone,
  damaged_infrastructure: Construction,
  assistance_request: HandHelping,
  other: CircleEllipsis,
};
