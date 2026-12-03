"use client";

import Link from "next/link";
import { HardDrive, Wifi, WifiOff } from "lucide-react";
import { useDemo } from "@/components/providers/demo-provider";
import { cn } from "@/lib/utils";

export function ConnectionPill({ className }: { className?: string }) {
  const { online, browserOnline, settings, hydrated } = useDemo();
  if (!hydrated) return null;
  const label = online ? "Online" : !browserOnline ? "Offline" : "Offline (simulated)";
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold",
        online ? "border-blue-300 bg-blue-50 text-blue-900" : "border-orange-400 bg-orange-100 text-orange-950",
        className,
      )}
      title={settings.simulateOffline ? "Simulated offline mode is on" : undefined}
    >
      {online ? <Wifi className="size-3.5" aria-hidden /> : <WifiOff className="size-3.5" aria-hidden />}
      <span className="sr-only">Demo connection: </span>
      {label}
    </span>
  );
}

export function PendingPill({ className }: { className?: string }) {
  const { pendingCount, persona } = useDemo();
  if (pendingCount === 0) return null;
  const href = persona.role === "resident" ? "/my-reports" : "/ops/desk";
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-yellow-500 bg-yellow-100 px-2.5 text-xs font-semibold text-yellow-950 hover:bg-yellow-200",
        className,
      )}
    >
      <HardDrive className="size-3.5" aria-hidden />
      {pendingCount} pending on device
    </Link>
  );
}
