"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, HardDrive, Send, WifiOff } from "lucide-react";
import { AdvisoryCard } from "@/components/advisories/advisory-card";
import { SectionTitle } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApp } from "@/components/providers/app-provider";
import { useLiveQuery } from "@/hooks/use-live-query";
import { barangayName, TAGLINE } from "@/lib/domain/constants";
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
