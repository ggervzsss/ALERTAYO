"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { FlaskConical } from "lucide-react";
import { useDemo } from "@/components/providers/demo-provider";
import { PROTOTYPE_NOTICE, TAGLINE } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";
import { ConnectionPill, PendingPill } from "./connection-status";
import { DemoControlsSheet } from "./demo-controls";
import { LogoMark } from "./logo";
import { homeForRole, isActive, navForRole, type NavItem } from "./nav-config";

function PrototypeNotice() {
  return (
    <div className="border-b border-yellow-400 bg-yellow-50 text-yellow-950">
      <p className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-1.5 text-xs sm:items-center">
        <FlaskConical className="mt-0.5 size-3.5 shrink-0 sm:mt-0" aria-hidden />
        <span>
          <strong>{PROTOTYPE_NOTICE.split(".")[0]}.</strong>
          {PROTOTYPE_NOTICE.slice(PROTOTYPE_NOTICE.indexOf(".") + 1)}
        </span>
      </p>
    </div>
  );
}

function NavLinks({ items, pathname, variant }: { items: NavItem[]; pathname: string | null; variant: "top" | "bottom" | "side" }) {
  return (
    <>
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = item.icon;
        return (
          <li key={item.href} className={variant === "bottom" ? "flex-1" : undefined}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center font-semibold transition-colors",
                variant === "bottom" &&
                  "min-h-14 flex-col justify-center gap-0.5 px-1 text-[11px] leading-tight text-muted-foreground aria-[current=page]:text-primary",
                variant === "top" &&
                  "min-h-10 gap-1.5 rounded-md px-3 text-sm text-muted-foreground hover:bg-accent aria-[current=page]:bg-blue-50 aria-[current=page]:text-primary",
                variant === "side" &&
                  "min-h-11 gap-3 rounded-md px-3 text-sm text-foreground hover:bg-accent aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground",
              )}
            >
              <Icon className={variant === "bottom" ? "size-5" : "size-4"} aria-hidden />
              <span className="text-center">{item.label}</span>
              {variant === "bottom" && active ? <span className="sr-only">(current page)</span> : null}
            </Link>
          </li>
        );
      })}
    </>
  );
}

function ActiveNav({ items, variant }: { items: NavItem[]; variant: "top" | "bottom" | "side" }) {
  const pathname = usePathname();
  return <NavLinks items={items} pathname={pathname} variant={variant} />;
}

function Nav({ items, variant }: { items: NavItem[]; variant: "top" | "bottom" | "side" }) {
  return (
    <Suspense fallback={<NavLinks items={items} pathname={null} variant={variant} />}>
      <ActiveNav items={items} variant={variant} />
    </Suspense>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { persona, initError } = useDemo();
  const items = navForRole(persona.role);
  const staff = persona.role === "barangay" || persona.role === "city";
  const roleHome = homeForRole(persona.role);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
          <Link href={roleHome} className="mr-auto flex items-center gap-2 rounded-md">
            <LogoMark className="size-9" />
            <span className="leading-tight">
              <span className="block text-base font-extrabold tracking-wide text-navy">ALERTAYO</span>
              <span className="block text-[11px] font-medium text-muted-foreground">{TAGLINE}</span>
            </span>
          </Link>
          {!staff ? (
            <nav aria-label="Main" className="hidden md:block">
              <ul className="flex items-center gap-1">
                <Nav items={items} variant="top" />
              </ul>
            </nav>
          ) : null}
          <div className="flex items-center gap-2">
            <PendingPill className="hidden sm:inline-flex" />
            <ConnectionPill />
            <DemoControlsSheet />
          </div>
        </div>
      </header>
      <PrototypeNotice />

      <div className="mx-auto flex w-full max-w-6xl flex-1">
        {staff ? (
          <nav aria-label="Operations" className="sticky top-[7.5rem] hidden h-fit w-56 shrink-0 p-4 pr-0 lg:block">
            <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Operations</p>
            <ul className="space-y-1">
              <Nav items={items} variant="side" />
            </ul>
            <p className="mt-6 px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Public view</p>
            <ul className="mt-2 space-y-1">
              <Nav
                items={[
                  { href: "/", label: "Resident home", icon: items[0].icon, exact: true },
                  { href: "/advisories", label: "Public advisories", icon: items[3].icon },
                ]}
                variant="side"
              />
            </ul>
          </nav>
        ) : null}
        <main id="main" tabIndex={-1} className={cn("w-full min-w-0 flex-1 px-4 pt-4 pb-28 outline-none", staff ? "lg:pb-10" : "md:pb-10")}>
          <PendingPill className="mb-3 sm:hidden" />
          {initError ? (
            <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-950">
              {initError}
            </div>
          ) : null}
          {children}
        </main>
      </div>

      <nav
        aria-label="Main"
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(11,31,58,0.06)]",
          staff ? "lg:hidden" : "md:hidden",
        )}
      >
        <ul className="mx-auto flex max-w-lg">
          <Nav items={items} variant="bottom" />
        </ul>
      </nav>
    </div>
  );
}
