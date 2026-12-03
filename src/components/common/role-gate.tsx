"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LoadingState } from "./states";
import { useDemo } from "@/components/providers/demo-provider";
import { ROLE_LABELS } from "@/lib/domain/constants";
import type { Role } from "@/lib/domain/types";
import { PERSONAS } from "@/lib/fixtures/personas";
import { homeForRole } from "@/components/layout/nav-config";

/**
 * Shows children only for the given demo roles. This is a simulated
 * permission check for the prototype — not real access control.
 */
export function RoleGate({
  roles,
  children,
  title = "This screen is for another demo role",
  reason,
  stayOnPage = false,
}: {
  roles: Role[];
  children: React.ReactNode;
  title?: string;
  reason?: string;
  /** Keep the current page after switching (default: go to the role's home). */
  stayOnPage?: boolean;
}) {
  const { persona, hydrated, setPersonaId } = useDemo();
  const router = useRouter();
  if (!hydrated) return <LoadingState rows={1} />;
  if (roles.includes(persona.role)) return <>{children}</>;
  const options = PERSONAS.filter((p) => roles.includes(p.role));
  return (
    <div className="mx-auto max-w-lg rounded-xl border bg-card p-5 shadow-sm">
      <p className="flex items-center gap-2 text-lg font-semibold">
        <Lock className="size-5 text-muted-foreground" aria-hidden /> {title}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        {reason ??
          `You are viewing as "${persona.name}" (${ROLE_LABELS[persona.role]}). Choose one of these demo roles to continue.`}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Demo roles are not real sign-in. They only simulate what each role would see.
      </p>
      <div className="mt-4 grid gap-2">
        {options.map((p) => (
          <Button
            key={p.id}
            variant="outline"
            className="h-auto justify-start py-2 text-left whitespace-normal"
            onClick={() => {
              setPersonaId(p.id);
              if (!stayOnPage) router.push(homeForRole(p.role));
            }}
          >
            <span>
              <span className="block font-semibold">Continue as {p.name}</span>
              <span className="block text-xs font-normal text-muted-foreground">{p.title}</span>
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
