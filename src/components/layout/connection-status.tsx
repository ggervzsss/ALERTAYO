"use client";

import Link from "next/link";
import { HardDrive, WifiOff } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/utils";

/** Shown only while the device has no connection. */
export function ConnectionPill({ className }: { className?: string }) {
  const { online, hydrated } = useApp();
  if (!hydrated || online) return null;
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-orange-400 bg-orange-100 px-2.5 text-xs font-semibold text-orange-950",
        className,
      )}
    >
      <WifiOff className="size-3.5" aria-hidden />
      Offline
    </span>
  );
}

export function PendingPill({ className }: { className?: string }) {
  const { pendingCount, persona } = useApp();
  if (pendingCount === 0) return null;
  const href = persona.role === "resident" ? "/my-reports" : "/admin/desk";
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full border border-yellow-500 bg-yellow-100 px-2.5 text-xs font-semibold text-yellow-950 hover:bg-yellow-200",
        className,
      )}
    >
      <HardDrive className="size-3.5" aria-hidden />
      {pendingCount} waiting to send
    </Link>
  );
}
