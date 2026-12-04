"use client";

import { useState } from "react";
import { Plus, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";
import { Field } from "@/components/common/field";
import { PageHeader } from "@/components/common/page-header";
import { RoleGate } from "@/components/common/role-gate";
import { ErrorState, LoadingState } from "@/components/common/states";
import { TimeText } from "@/components/common/timestamp";
import { useApp } from "@/components/providers/app-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useLiveQuery } from "@/hooks/use-live-query";
import type { StaffAccount } from "@/lib/data/supabase-backend";
import { barangayName, BARANGAYS, ROLE_LABELS } from "@/lib/domain/constants";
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
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="border-b bg-muted/60 text-left text-xs text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-2 font-semibold">Name</th>
                <th className="px-4 py-2 font-semibold">Type</th>
                <th className="px-4 py-2 font-semibold">Email</th>
                <th className="px-4 py-2 font-semibold">Last sign-in</th>
                <th className="px-4 py-2 font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data!.map((a) => (
                <tr key={a.id} className={a.isActive ? undefined : "bg-muted/40 text-muted-foreground"}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{a.name}</p>
                    <p className="text-xs text-muted-foreground">{a.title}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={a.role === "city" ? "navy" : a.role === "responder" ? "orange" : "blue"}>{ROLE_LABELS[a.role]}</Badge>
                    {a.barangay ? <p className="mt-1 text-xs">{barangayName(a.barangay)}</p> : null}
                    {!a.isActive ? <p className="mt-1 text-xs font-semibold text-red-800">Deactivated</p> : null}
                  </td>
                  <td className="px-4 py-3 break-all">{a.email}</td>
                  <td className="px-4 py-3">{a.lastSignInAt ? <TimeText iso={a.lastSignInAt} /> : "Never"}</td>
                  <td className="px-4 py-3 text-right">
                    {a.id === persona.id ? (
                      <span className="text-xs text-muted-foreground">You</span>
                    ) : (
                      <Button size="sm" variant="outline" disabled={busyId === a.id} onClick={() => void toggle(a)}>
                        {a.isActive ? <UserX aria-hidden /> : <UserCheck aria-hidden />}
                        {a.isActive ? "Deactivate" : "Reactivate"}
                        <span className="sr-only"> {a.name}</span>
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {creating ? <CreateDialog onClose={() => setCreating(false)} onCreated={q.reload} /> : null}
    </div>
  );
}

export function AccountsScreen() {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Staff accounts"
        description="Barangay operations, city operations and response-team accounts. Residents create their own accounts."
      />
      <RoleGate roles={["city"]}>
        <Accounts />
      </RoleGate>
    </div>
  );
}
