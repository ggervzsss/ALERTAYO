import {
  BookOpen,
  ClipboardList,
  FilePlus2,
  Headset,
  House,
  Inbox,
  Map as MapIcon,
  Megaphone,
  Tent,
  Truck,
} from "lucide-react";
import type { Role } from "@/lib/domain/types";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Extra path prefixes that should also mark this item active. */
  match?: string[];
  exact?: boolean;
}

export function navForRole(role: Role): NavItem[] {
  switch (role) {
    case "public":
      return [
        { href: "/", label: "Home", icon: House, exact: true },
        { href: "/advisories", label: "Advisories", icon: Megaphone },
        { href: "/map", label: "Map", icon: MapIcon, match: ["/centers"] },
        { href: "/prepare", label: "Prepare", icon: BookOpen },
        { href: "/report", label: "Report", icon: FilePlus2 },
      ];
    case "resident":
      return [
        { href: "/", label: "Home", icon: House, exact: true },
        { href: "/advisories", label: "Advisories", icon: Megaphone },
        { href: "/map", label: "Map", icon: MapIcon, match: ["/centers"] },
        { href: "/report", label: "Report", icon: FilePlus2 },
        { href: "/my-reports", label: "My reports", icon: ClipboardList },
      ];
    case "barangay":
    case "city":
      return [
        { href: "/ops", label: "Inbox", icon: Inbox, exact: true, match: ["/ops/incidents"] },
        { href: "/ops/desk", label: "Assistance desk", icon: Headset },
        { href: "/map", label: "Map", icon: MapIcon },
        { href: "/ops/advisories", label: "Advisories", icon: Megaphone },
        { href: "/ops/centers", label: "Centers", icon: Tent },
      ];
    case "responder":
      return [
        { href: "/responder", label: "Assignments", icon: Truck },
        { href: "/map", label: "Map", icon: MapIcon },
        { href: "/advisories", label: "Advisories", icon: Megaphone },
        { href: "/centers", label: "Centers", icon: Tent },
      ];
  }
}

export function homeForRole(role: Role): string {
  if (role === "barangay" || role === "city") return "/ops";
  if (role === "responder") return "/responder";
  return "/";
}

export function isActive(item: NavItem, pathname: string | null): boolean {
  if (!pathname) return false;
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p, i) =>
    i === 0 && item.exact ? pathname === p : pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`),
  );
}
