"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { LogOut, Phone, UserRound } from "lucide-react";
import { AdvisoryCountBadge } from "@/components/advisories/advisory-badge";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { barangayName, ROLE_LABELS, TAGLINE } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";
import { ConnectionPill, PendingPill } from "./connection-status";
import { InstallBanner } from "./install-prompt";
import { LogoMark, Wordmark } from "./logo";
import { canOpen, homeForRole, isActive, isPublicPath, isStaffRole, navForRole, redirectFor, type NavItem } from "./nav-config";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Splash({ message }: { message?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-primary px-6 text-center text-white">
      <LogoMark className="size-20 drop-shadow-lg" />
      <div>
        <Wordmark light className="[&>span]:text-3xl" />
        <p className="mt-1 text-sm text-blue-100">{TAGLINE}</p>
      </div>
      {message ? (
        <p role="alert" className="max-w-sm rounded-lg bg-white/10 px-4 py-3 text-sm">
          {message}
        </p>
      ) : (
        <span role="status" className="mt-2 inline-flex items-center gap-2 text-sm text-blue-100">
          <span className="size-2 animate-pulse rounded-full bg-yellow-300" aria-hidden /> Loading…
        </span>
      )}
    </div>
  );
}

function NavLinks({ items, pathname, variant }: { items: NavItem[]; pathname: string; variant: "top" | "bottom" | "side" }) {
  return (
    <>
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = item.icon;
        if (item.primary && variant !== "side") {
          return (
            <li key={item.href} className={variant === "bottom" ? "min-w-0 flex-1" : undefined}>
              <Link
                href={item.href}
                aria-label={item.ariaLabel}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center font-semibold",
                  variant === "bottom" &&
                    "min-h-14 flex-col justify-end gap-0.5 px-1 pb-1.5 text-[11px] leading-tight text-red-800",
                  variant === "top" &&
                    "min-h-10 gap-1.5 rounded-full bg-red-700 px-4 text-sm text-white shadow-sm hover:bg-red-800 aria-[current=page]:ring-2 aria-[current=page]:ring-red-200",
                )}
              >
                {variant === "bottom" ? (
                  <span className="-mt-6 flex size-14 items-center justify-center rounded-full bg-red-700 text-white shadow-lg ring-4 ring-card transition-colors group-hover:bg-red-800 group-active:scale-95 group-aria-[current=page]:bg-red-800">
                    <Icon className="size-7" aria-hidden />
                  </span>
                ) : (
                  <Icon className="size-4" aria-hidden />
                )}
                <span className={cn("truncate", variant === "bottom" && "max-w-full text-center")}>{item.label}</span>
              </Link>
            </li>
          );
        }
        return (
          <li key={item.href} className={variant === "bottom" ? "min-w-0 flex-1" : undefined}>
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
                  "min-h-10 gap-3 rounded-md px-3 text-sm text-blue-50 hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-primary",
              )}
            >
              <span className="relative inline-flex">
                <Icon className={variant === "bottom" ? "size-5" : "size-4"} aria-hidden />
                {item.badge === "advisories" ? <AdvisoryCountBadge /> : null}
              </span>
              <span className={cn("truncate", variant === "bottom" && "max-w-full text-center")}>
                {variant === "bottom" && item.shortLabel ? (
                  <>
                    <span aria-hidden>{item.shortLabel}</span>
                    <span className="sr-only">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </>
  );
}

function AccountButton({ className }: { className?: string }) {
  const { persona } = useApp();
  return (
    <Link
      href="/account"
      aria-label={`My account: ${persona.name}`}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground ring-2 ring-blue-100 hover:bg-blue-800",
        className,
      )}
    >
      {initials(persona.name)}
    </Link>
  );
}

function ShellError() {
  const { initError } = useApp();
  if (!initError) return null;
  return (
    <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-950">
      {initError}
    </div>
  );
}

/** Layout for residents and response teams: phone-first with a bottom tab bar. */
function MobileLayout({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const { persona } = useApp();
  const items = navForRole(persona.role);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-card/85">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2 sm:px-6">
          <Link href={homeForRole(persona.role)} className="mr-auto flex items-center gap-2 rounded-md">
            <LogoMark className="size-9" />
            <span className="leading-tight">
              <Wordmark />
              <span className="block text-[11px] font-medium text-muted-foreground">
                {persona.role === "responder" ? persona.title : barangayName(persona.barangay)}
              </span>
            </span>
          </Link>
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              <NavLinks items={items} pathname={pathname} variant="top" />
            </ul>
          </nav>
          <ConnectionPill />
          <a
            href="tel:911"
            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-red-600 px-3 text-xs font-bold text-white hover:bg-red-700"
          >
            <Phone className="size-3.5" aria-hidden /> 911
          </a>
          <AccountButton />
        </div>
      </header>

      <main id="main" tabIndex={-1} data-shell="app" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 outline-none sm:px-6 sm:pt-6 md:pb-12">
        {/* Offer the install once, on the home screen, not above every task. */}
        {pathname === homeForRole(persona.role) ? <InstallBanner className="mb-4" /> : null}
        <PendingPill className="mb-3" />
        <ShellError />
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(11,31,58,0.06)] md:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          <NavLinks items={items} pathname={pathname} variant="bottom" />
        </ul>
      </nav>
    </div>
  );
}

/** Layout for barangay and city operations: sidebar on desktop, tab bar on phones. */
function StaffLayout({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const { persona, signOut } = useApp();
  const items = navForRole(persona.role);
  const scope = persona.role === "city" ? "City of San Pedro" : barangayName(persona.barangay);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-navy text-white lg:flex">
        <Link href="/admin" className="flex items-center gap-3 px-5 py-5">
          <LogoMark className="size-10" />
          <span className="leading-tight">
            <Wordmark light />
            <span className="block text-[11px] text-blue-200">Operations console</span>
          </span>
        </Link>
        <p className="px-5 pb-2 text-[11px] font-semibold tracking-wider text-blue-300 uppercase">{scope}</p>
        <nav aria-label="Operations" className="flex-1 overflow-y-auto px-3">
          <ul className="space-y-1">
            <NavLinks items={items} pathname={pathname} variant="side" />
          </ul>
        </nav>
        <div className="border-t border-white/10 p-3">
          <Link href="/account" className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-white/10">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-yellow-400 text-xs font-bold text-navy">
              {initials(persona.name)}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">{persona.name}</span>
              <span className="block truncate text-xs text-blue-200">{persona.title || ROLE_LABELS[persona.role]}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="mt-1 flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-sm text-blue-100 hover:bg-white/10"
          >
            <LogOut className="size-4" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-card/85">
          <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2 sm:px-6 lg:px-8">
            <Link href="/admin" className="mr-auto flex items-center gap-2 lg:hidden">
              <LogoMark className="size-9" />
              <span className="leading-tight">
                <Wordmark />
                <span className="block text-[11px] text-muted-foreground">{scope}</span>
              </span>
            </Link>
            <p className="mr-auto hidden text-sm text-muted-foreground lg:block">
              <span className="font-semibold text-foreground">{scope}</span> · {ROLE_LABELS[persona.role]}
            </p>
            <PendingPill />
            <ConnectionPill />
            <AccountButton className="lg:hidden" />
            <Button variant="outline" size="sm" className="hidden lg:inline-flex" asChild>
              <Link href="/account">
                <UserRound aria-hidden /> Account
              </Link>
            </Button>
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          data-shell="ops"
          className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-5 pb-28 outline-none sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-12"
        >
          <ShellError />
          {children}
        </main>
      </div>

      <nav
        aria-label="Operations"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(11,31,58,0.06)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl">
          <NavLinks items={items.slice(0, 5)} pathname={pathname} variant="bottom" />
        </ul>
      </nav>
    </div>
  );
}

function GatedShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { ready, signedIn, persona, initError } = useApp();
  const next = useSearchParams()?.get("next") ?? null;
  let target = ready ? redirectFor(pathname, signedIn, persona.role) : null;
  // After signing in, return to the page that asked for it.
  if (target && signedIn && pathname === "/login" && next && /^\/(?!\/)/.test(next) && canOpen(next, persona.role)) {
    target = next;
  }

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (!ready) return <Splash />;
  if (initError && !signedIn && !isPublicPath(pathname)) return <Splash message={initError} />;
  if (target) return <Splash />;
  if (isPublicPath(pathname) && !signedIn) return <>{children}</>;
  if (isStaffRole(persona.role)) return <StaffLayout pathname={pathname}>{children}</StaffLayout>;
  return <MobileLayout pathname={pathname}>{children}</MobileLayout>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <Suspense fallback={<Splash />}>
        <GatedShell>{children}</GatedShell>
      </Suspense>
    </>
  );
}
