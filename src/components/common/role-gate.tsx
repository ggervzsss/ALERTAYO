"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { LoadingState } from "./states";
import { useApp } from "@/components/providers/app-provider";
import { homeForRole } from "@/components/layout/nav-config";
import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/domain/types";

/**
 * Shows children only to the given roles. The server enforces the same rules
 * on every request; this only keeps people from opening screens they can't use.
 */
export function RoleGate({
  roles,
  children,
  title = "You don't have access to this page",
  reason,
}: {
  roles: Role[];
  children: React.ReactNode;
  title?: string;
  reason?: string;
}) {
  const { persona, ready } = useApp();
  if (!ready) return <LoadingState rows={1} />;
  if (roles.includes(persona.role)) return <>{children}</>;
  return (
    <div className="mx-auto max-w-lg rounded-xl border bg-card p-5 shadow-sm in-data-[shell=ops]:mx-0">
      <p className="flex items-center gap-2 text-lg font-semibold">
        <Lock className="size-5 text-muted-foreground" aria-hidden /> {title}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        {reason ?? "This page is for another type of account. If you think you should have access, contact City Operations."}
      </p>
      <Button asChild className="mt-4">
        <Link href={homeForRole(persona.role)}>Go to my home screen</Link>
      </Button>
    </div>
  );
}
