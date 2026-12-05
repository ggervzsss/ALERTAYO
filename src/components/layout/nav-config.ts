import {
  ClipboardList,
  Headset,
  House,
  LayoutDashboard,
  Map as MapIcon,
  Megaphone,
  Plus,
  Tent,
  Truck,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Role } from "@/lib/domain/types";

export interface NavItem {
  href: string;
  label: string;
  /** Label for the phone tab bar, where a long one would be cut off. */
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Extra path prefixes that should also mark this item active. */
  match?: string[];
  exact?: boolean;
  /** The main action: drawn as a raised round button in the tab bar. */
  primary?: boolean;
  /** Fuller accessible name, when the short label needs context. */
  ariaLabel?: string;
  /** Show the count of new advisories on the icon. */
  badge?: "advisories";
}

export function isStaffRole(role: Role): boolean {
  return role === "barangay" || role === "city";
}

export function navForRole(role: Role): NavItem[] {
  switch (role) {
    case "resident":
    case "public":
      return [
        { href: "/", label: "Home", icon: House, exact: true },
        { href: "/advisories", label: "Advisories", icon: Megaphone, badge: "advisories" },
        { href: "/report", label: "Report", icon: Plus, primary: true, ariaLabel: "Report an incident" },
        { href: "/my-reports", label: "My reports", icon: ClipboardList },
        { href: "/map", label: "Map", icon: MapIcon, match: ["/centers"] },
      ];
    case "responder":
      return [
        { href: "/responder", label: "Assignments", icon: Truck },
        { href: "/map", label: "Map", icon: MapIcon },
        { href: "/advisories", label: "Advisories", icon: Megaphone, badge: "advisories" },
        { href: "/centers", label: "Centers", icon: Tent },
        { href: "/account", label: "Account", icon: UserRound },
      ];
    case "barangay":
    case "city": {
      const items: NavItem[] = [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, match: ["/admin/incidents"] },
        { href: "/admin/desk", label: "Assistance desk", shortLabel: "Desk", icon: Headset },
        { href: "/admin/map", label: "Map", icon: MapIcon },
        { href: "/admin/advisories", label: "Advisories", icon: Megaphone },
        { href: "/admin/centers", label: "Evacuation centers", shortLabel: "Centers", icon: Tent },
      ];
      if (role === "city") items.push({ href: "/admin/accounts", label: "Staff accounts", icon: UsersRound });
      return items;
    }
  }
}

/** Secondary links shown in menus. */
export const RESIDENT_MORE: NavItem[] = [
  { href: "/centers", label: "Evacuation centers", icon: Tent },
  { href: "/account", label: "My account", icon: UserRound },
];

export function homeForRole(role: Role): string {
  if (isStaffRole(role)) return "/admin";
  if (role === "responder") return "/responder";
  if (role === "public") return "/login";
  return "/";
}

export const PUBLIC_PATHS = ["/login", "/signup", "/privacy"];
const SHARED_PATHS = ["/advisories", "/map", "/centers", "/prepare", "/account", "/privacy"];

function under(pathname: string, prefix: string): boolean {
  return prefix === "/" ? pathname === "/" : pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => under(pathname, p));
}

/** Whether a signed-in account with this role may open the page. */
export function canOpen(pathname: string, role: Role): boolean {
  if (SHARED_PATHS.some((p) => under(pathname, p))) return true;
  switch (role) {
    case "resident":
      return ["/", "/report", "/my-reports"].some((p) => under(pathname, p));
    case "responder":
      return under(pathname, "/responder");
    case "barangay":
      return under(pathname, "/admin") && !under(pathname, "/admin/accounts");
    case "city":
      return under(pathname, "/admin");
    default:
      return false;
  }
}

/** Where to send someone who opens `pathname`, or null to stay. */
export function redirectFor(pathname: string, signedIn: boolean, role: Role): string | null {
  const publicPage = isPublicPath(pathname);
  if (!signedIn) {
    if (publicPage) return null;
    return pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname)}`;
  }
  if (publicPage) return under(pathname, "/privacy") ? null : homeForRole(role);
  return canOpen(pathname, role) ? null : homeForRole(role);
}

export function isActive(item: NavItem, pathname: string | null): boolean {
  if (!pathname) return false;
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p, i) =>
    i === 0 && item.exact ? pathname === p : pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`),
  );
}
