"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, ClipboardList, FilePlus2, HardDrive, Phone, Send, Tent, WifiOff } from "lucide-react";
import { AdvisoryCard } from "@/components/advisories/advisory-card";
import { SectionTitle } from "@/components/common/page-header";
import { CapacityBadge, CenterStatusBadge } from "@/components/common/status-badges";
import { LastUpdated } from "@/components/common/timestamp";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { availableSpaces } from "@/lib/domain/centers";
import { barangayName, EMERGENCY_NOTICE, TAGLINE } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";

/** Shown only when something needs attention: offline, or reports waiting on this phone. */
function DeviceStatusCard() {
  const { online, pendingCount, flushPending, flushing } = useApp();
  if (online && pendingCount === 0) return null;
  return (
    <Card className={cn("flex flex-wrap items-center gap-3 p-3", !online ? "border-orange-300 bg-orange-50" : "border-yellow-400 bg-yellow-50")}>
      {online ? <HardDrive className="size-5 text-yellow-800" aria-hidden /> : <WifiOff className="size-5 text-orange-700" aria-hidden />}
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{online ? "Reports waiting to send" : "You're offline"}</p>
        <p className="text-muted-foreground">
          {pendingCount > 0
            ? `${pendingCount} report${pendingCount === 1 ? "" : "s"} saved on this phone${online ? "." : " — sent automatically when you're back online."}`
            : "You can still make a report. It is saved on this phone and sent when you're back online."}
        </p>
      </div>
      {pendingCount > 0 && online ? (
        <Button size="sm" disabled={flushing} onClick={() => flushPending()}>
          <Send aria-hidden /> {flushing ? "Sending…" : "Send now"}
        </Button>
      ) : null}
    </Card>
  );
}

export function ResidentHome() {
  const { backend, persona } = useApp();
  const advisories = useLiveQuery(() => backend.listAdvisories(), [backend], ["advisories"]);
  const centers = useLiveQuery(() => backend.listCenters(), [backend], ["centers"]);
  const current = advisories.data?.filter((a) => a.status === "active") ?? [];
  const outdatedCount = advisories.data?.filter((a) => a.status !== "active").length ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section aria-labelledby="welcome" className="space-y-3">
        <div>
          <h1 id="welcome" className="text-xl font-bold sm:text-2xl">
            {`Hello, ${persona.name.split(" ")[0]}`}
          </h1>
          <p className="text-sm text-muted-foreground">
            {barangayName(persona.barangay)}, San Pedro · {TAGLINE}
          </p>
        </div>
        <DeviceStatusCard />
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/report"
            className="flex min-h-20 items-center gap-3 rounded-xl bg-red-700 p-4 text-white shadow-sm hover:bg-red-800"
          >
            <FilePlus2 className="size-8 shrink-0" aria-hidden />
            <span>
              <span className="block text-lg font-bold">Report an incident</span>
              <span className="block text-sm text-red-50">Flooding, blocked road, damage, or request for help</span>
            </span>
          </Link>
          <Link
            href="/my-reports"
            className="flex min-h-20 items-center gap-3 rounded-xl border-2 border-primary bg-card p-4 text-primary shadow-sm hover:bg-blue-50"
          >
            <ClipboardList className="size-8 shrink-0" aria-hidden />
            <span>
              <span className="block text-lg font-bold">View my reports</span>
              <span className="block text-sm text-muted-foreground">Track verification and response updates</span>
            </span>
          </Link>
        </div>
        <a
          href="tel:911"
          className="flex min-h-12 items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 text-sm font-semibold text-red-900 hover:bg-red-100"
        >
          <Phone className="size-4 shrink-0" aria-hidden /> {EMERGENCY_NOTICE}
        </a>
      </section>

      <section aria-labelledby="home-adv">
        <SectionTitle
          action={
            <Link href="/advisories" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline">
              All advisories <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <span id="home-adv">Latest advisories</span>
        </SectionTitle>
        {advisories.loading ? (
          <LoadingState rows={2} label="Loading advisories…" />
        ) : advisories.error ? (
          <ErrorState message={advisories.error} onRetry={advisories.reload} />
        ) : current.length === 0 ? (
          <EmptyState title="No current advisories" description="New advisories from City Operations will appear here." />
        ) : (
          <div className="space-y-3">
            {current.slice(0, 2).map((a) => (
              <AdvisoryCard key={a.id} advisory={a} href={`/advisories/${a.id}`} compact />
            ))}
            {outdatedCount > 0 ? (
              <p className="text-sm text-muted-foreground">
                {outdatedCount} older advisor{outdatedCount === 1 ? "y has" : "ies have"} been replaced and{" "}
                {outdatedCount === 1 ? "is" : "are"} marked outdated.{" "}
                <Link href="/advisories" className="font-semibold text-primary underline">
                  See history
                </Link>
              </p>
            ) : null}
          </div>
        )}
      </section>

      <section aria-labelledby="home-centers">
        <SectionTitle
          action={
            <Link href="/centers" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary hover:underline">
              All centers <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <span id="home-centers">Evacuation centers</span>
        </SectionTitle>
        {centers.loading ? (
          <LoadingState rows={2} label="Loading centers…" />
        ) : centers.error ? (
          <ErrorState message={centers.error} onRetry={centers.reload} />
        ) : (
          <ul className="space-y-2">
            {[...(centers.data ?? [])]
              .sort((a, b) => Number(b.barangay === persona.barangay) - Number(a.barangay === persona.barangay))
              .map((c) => (
              <li key={c.id}>
                <Card className="p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <Tent className="size-4 shrink-0 text-primary" aria-hidden /> {c.name}
                      </p>
                      <p className="text-sm text-muted-foreground">{barangayName(c.barangay)}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <CenterStatusBadge value={c.status} />
                      {c.status === "open" || c.status === "full" ? <CapacityBadge center={c} /> : null}
                    </div>
                  </div>
                  <p className="mt-1 text-sm">
                    <strong>{availableSpaces(c)}</strong> of {c.capacity} spaces available
                    {c.needs.length > 0 ? ` · ${c.needs.length} outstanding need${c.needs.length === 1 ? "" : "s"}` : ""}
                  </p>
                  <LastUpdated iso={c.updatedAt} staleAfterHours={12} className="mt-1" />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        href="/prepare"
        className="flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 shadow-sm hover:bg-accent"
      >
        <BookOpen className="size-6 text-primary" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold">Preparedness information</span>
          <span className="block text-sm text-muted-foreground">Go-bag checklist and what to do before, during and after a typhoon</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </div>
  );
}
