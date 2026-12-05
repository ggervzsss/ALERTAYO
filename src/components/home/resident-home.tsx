"use client";

import { PageLayout } from "@/components/layout/page";
import { HardDrive, Send, WifiOff } from "lucide-react";
import { EmergencyHotlines, GuideGrid } from "@/components/prepare/prepare-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApp } from "@/components/providers/app-provider";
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
  const { persona } = useApp();

  return (
    <PageLayout className="space-y-6">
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

      <EmergencyHotlines />

      <section aria-labelledby="be-prepared">
        <h2 id="be-prepared" className="text-base font-bold sm:text-lg">
          Be prepared
        </h2>
        <p className="mb-2 text-sm text-muted-foreground">Tap a guide to see what to do.</p>
        <GuideGrid />
      </section>
    </PageLayout>
  );
}
