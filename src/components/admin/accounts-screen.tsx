"use client";

import { PageLayout } from "@/components/layout/page";
import { useState } from "react";
import { Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";
import { Field } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { RelativeTime } from "@/components/common/timestamp";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useLiveQuery } from "@/hooks/use-live-query";
import type { StaffAccount } from "@/lib/data/supabase-backend";
import { barangayName, BARANGAYS } from "@/lib/domain/constants";
import { cn } from "@/lib/utils";
import { errorMessage, ValidationError } from "@/lib/domain/errors";

const ROLE_OPTIONS: { value: StaffAccount["role"]; label: string; hint: string }[] = [
  { value: "barangay", label: "Barangay operations", hint: "Handles reports and centers for one barangay." },
  { value: "responder", label: "Response team", hint: "Receives assignments on the mobile app." },
  { value: "city", label: "City operations", hint: "Full access, including advisories and accounts." },
];

function suggestPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function CreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { backend } = useApp();
  const [form, setForm] = useState({
    role: "barangay" as StaffAccount["role"],
    fullName: "",
    title: "",
    barangayId: "",
    email: "",
    phone: "",
    password: suggestPassword(),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const phoneOptional = form.role === "city";

  async function submit() {
    setErrors({});
    if (!phoneOptional && !form.phone.trim()) {
      setErrors({ phone: "Enter a mobile number for this account." });
      toast.error("Please check the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      await backend.createStaffAccount({
        role: form.role,
        fullName: form.fullName.trim(),
        title: form.title.trim(),
        barangayId: form.role === "barangay" ? form.barangayId : undefined,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      toast.success(`Account created for ${form.fullName.trim()}. Share the email and password with them securely.`);
      onCreated();
      onClose();
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New staff account</DialogTitle>
          <DialogDescription>The person can sign in right away with this email and password, and change the password under My account.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Account type" error={errors.role} hint={ROLE_OPTIONS.find((r) => r.value === form.role)?.hint}>
            {(p) => (
              <NativeSelect {...p} value={form.role} onChange={set("role")}>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          {form.role === "barangay" ? (
            <Field label="Barangay" error={errors.barangayId}>
              {(p) => (
                <NativeSelect {...p} value={form.barangayId} onChange={set("barangayId")}>
                  <option value="">Choose a barangay…</option>
                  {BARANGAYS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ) : null}
          <Field label={form.role === "responder" ? "Team name" : "Full name"} error={errors.fullName}>
            {(p) => <Input {...p} value={form.fullName} onChange={set("fullName")} placeholder={form.role === "responder" ? "Rescue Team Charlie" : ""} />}
          </Field>
          <Field label={form.role === "responder" ? "Unit" : "Position"} error={errors.title}>
            {(p) => (
              <Input
                {...p}
                value={form.title}
                onChange={set("title")}
                placeholder={form.role === "responder" ? "Water search and rescue" : form.role === "barangay" ? "Barangay DRRM Officer" : "Operations Officer"}
              />
            )}
          </Field>
          <Field label="Email" error={errors.email}>
            {(p) => <Input {...p} type="email" autoComplete="off" autoCapitalize="none" value={form.email} onChange={set("email")} />}
          </Field>
          <Field
            label="Mobile number"
            optional={phoneOptional}
            error={errors.phone}
            hint={form.role === "responder" ? "The team's contact number, so operations can reach them." : undefined}
          >
            {(p) => (
              <Input {...p} type="tel" inputMode="tel" autoComplete="off" placeholder="09XX XXX XXXX" value={form.phone} onChange={set("phone")} />
            )}
          </Field>
          <Field label="Temporary password" error={errors.password} hint="Generated for you. Copy it before saving.">
            {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={set("password")} />}
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy}>
            <Plus aria-hidden /> {busy ? "Creating…" : "Create account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AccountRow({ account: a, self, busy, onToggle }: { account: StaffAccount; self: boolean; busy: boolean; onToggle: () => void }) {
  return (
    <li
      className={cn(
        "grid items-center gap-x-6 gap-y-2 p-4 @xl:grid-cols-[minmax(0,1fr)_auto] @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem_8.5rem]",
        !a.isActive && "bg-muted/40",
      )}
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className={cn("font-semibold", !a.isActive && "text-muted-foreground")}>{a.name}</span>
          {!a.isActive ? <span className="text-xs font-semibold text-red-800">Deactivated</span> : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {a.title}
          {a.barangay ? `, ${barangayName(a.barangay)}` : ""}
        </p>
      </div>
      <p className="min-w-0 text-sm break-all @xl:col-start-1 @xl:row-start-2 @4xl:col-start-2 @4xl:row-start-1">{a.email}</p>
      {/* Sign-in and the action: one line under the details on a phone, a column on the right when wider, two columns on a large screen. */}
      <div className="mt-1 flex items-center justify-between gap-3 @xl:col-start-2 @xl:row-span-2 @xl:row-start-1 @xl:mt-0 @4xl:contents">
        <p className="text-xs text-muted-foreground">
          {a.lastSignInAt ? <RelativeTime iso={a.lastSignInAt} prefix="Signed in" /> : "Never signed in"}
        </p>
        {self ? (
          <span className="px-3 text-sm text-muted-foreground @4xl:justify-self-end">You</span>
        ) : (
          <Button size="sm" variant="outline" className="min-h-10 @4xl:justify-self-end" disabled={busy} onClick={onToggle}>
            {a.isActive ? <UserX aria-hidden /> : <UserCheck aria-hidden />}
            {a.isActive ? "Deactivate" : "Reactivate"}
            <span className="sr-only"> {a.name}</span>
          </Button>
        )}
      </div>
    </li>
  );
}

function Accounts() {
  const { backend, persona } = useApp();
  const q = useLiveQuery(() => backend.listStaff(), [backend], []);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggle(a: StaffAccount) {
    setBusyId(a.id);
    try {
      await backend.setStaffActive(a.id, !a.isActive);
      toast.success(a.isActive ? `${a.name} can no longer sign in.` : `${a.name} can sign in again.`);
      q.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <Button onClick={() => setCreating(true)}>
        <Plus aria-hidden /> New staff account
      </Button>
      {q.loading ? (
        <LoadingState />
      ) : q.error ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <div className="space-y-6">
          {ROLE_OPTIONS.map((group) => {
            const people = q.data!.filter((a) => a.role === group.value);
            if (people.length === 0) return null;
            return (
              <section key={group.value} aria-labelledby={`acc-${group.value}`}>
                <h2 id={`acc-${group.value}`} className="mb-2 flex items-baseline gap-2 text-base font-bold">
                  {group.value === "responder" ? "Response teams" : group.label}
                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">{people.length}</span>
                </h2>
                <Card className="@container p-0">
                  <ul className="divide-y">
                    {people.map((a) => (
                      <AccountRow key={a.id} account={a} self={a.id === persona.id} busy={busyId === a.id} onToggle={() => void toggle(a)} />
                    ))}
                  </ul>
                </Card>
              </section>
            );
          })}
        </div>
      )}
      {creating ? <CreateDialog onClose={() => setCreating(false)} onCreated={q.reload} /> : null}
    </div>
  );
}

export function AccountsScreen() {
  return (
    <PageLayout width="wide">
      <PageHeader
        title="Staff accounts"
        description="Barangay operations, city operations and response-team accounts. Residents create their own accounts."
      />
      <RoleGate roles={["city"]}>
        <Accounts />
      </RoleGate>
    </PageLayout>
  );
}
