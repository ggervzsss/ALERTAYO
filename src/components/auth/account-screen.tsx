"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, KeyRound, LogOut, Phone, Save, ShieldCheck, Smartphone, Tent } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { PageHeader, SectionTitle } from "@/components/common/page-header";
import { InstallInstructions, useInstall } from "@/components/layout/install-prompt";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { barangayName, BARANGAYS, HOTLINES, ROLE_LABELS } from "@/lib/domain/constants";
import { errorMessage, ValidationError } from "@/lib/domain/errors";
import { PasswordInput } from "./password-input";

function ProfileForm() {
  const { persona, backend, setProfile, online } = useApp();
  const isResident = persona.role === "resident";
  // City operations (the administrator) is the only account without a required mobile number.
  const phoneOptional = persona.role === "city";
  const [name, setName] = useState(persona.name);
  const [phone, setPhone] = useState(persona.phone ?? "");
  const [barangay, setBarangay] = useState(persona.barangay ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!phoneOptional && !phone.trim()) {
      setErrors({ phone: "Enter your mobile number." });
      toast.error("Please add your mobile number.");
      return;
    }
    setBusy(true);
    try {
      const p = await backend.updateMyProfile({
        name: name.trim(),
        phone: phone.trim(),
        barangay: isResident ? barangay || null : persona.barangay,
      });
      setProfile(p);
      toast.success("Profile saved.");
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="Full name" error={errors.name}>
        {(p) => <Input {...p} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label="Mobile number" optional={phoneOptional} error={errors.phone} hint={phoneOptional ? undefined : "So responders and operations can call you back."}>
        {(p) => <Input {...p} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
      </Field>
      {isResident ? (
        <Field label="Barangay" error={errors.barangay}>
          {(p) => (
            <NativeSelect {...p} value={barangay} onChange={(e) => setBarangay(e.target.value)}>
              {BARANGAYS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
      ) : null}
      <Button type="submit" disabled={busy || !online}>
        <Save aria-hidden /> {busy ? "Saving…" : "Save changes"}
      </Button>
      {!online ? <p className="text-sm text-muted-foreground">Connect to the internet to change your profile.</p> : null}
    </form>
  );
}

function PasswordForm() {
  const { backend, online } = useApp();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      await backend.changePassword(password);
      setPassword("");
      setConfirm("");
      toast.success("Password changed.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <Field label="New password" hint="At least 8 characters." error={error ?? undefined}>
        {(p) => <PasswordInput {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <Field label="Confirm new password">
        {(p) => <PasswordInput {...p} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}
      </Field>
      <Button type="submit" variant="outline" disabled={busy || !online}>
        <KeyRound aria-hidden /> {busy ? "Changing…" : "Change password"}
      </Button>
    </form>
  );
}

function InstallCard() {
  const { state, install } = useInstall();
  return (
    <Card className="p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Smartphone className="size-5 text-primary" aria-hidden /> ALERTAYO on your phone
      </p>
      {state === "installed" ? (
        <p className="mt-1 text-sm text-muted-foreground">Installed. Open ALERTAYO from your home screen.</p>
      ) : state === "prompt" ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-muted-foreground">Add ALERTAYO to your home screen for quick access.</p>
          <Button size="sm" onClick={() => void install()}>
            Install ALERTAYO
          </Button>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-muted-foreground">Add ALERTAYO to your home screen:</p>
          <InstallInstructions state={state} />
        </div>
      )}
    </Card>
  );
}

export function AccountScreen() {
  const { persona, signOut } = useApp();
  const staff = persona.role === "barangay" || persona.role === "city";
  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="My account" />

      <Card className="flex items-center gap-4 p-4">
        <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
          {persona.name
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => w[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{persona.name}</p>
          <p className="truncate text-sm text-muted-foreground">{persona.email}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-primary">
              <ShieldCheck className="size-3.5" aria-hidden /> {ROLE_LABELS[persona.role]}
            </span>
            {persona.title && persona.title !== ROLE_LABELS[persona.role] ? (
              <span className="text-muted-foreground">{persona.title}</span>
            ) : null}
            {persona.barangay ? <span className="text-muted-foreground">· {barangayName(persona.barangay)}</span> : null}
          </p>
        </div>
      </Card>

      <section>
        <SectionTitle>Profile</SectionTitle>
        <Card className="p-4">
          <ProfileForm />
        </Card>
      </section>

      {!staff ? <InstallCard /> : null}

      {persona.role === "resident" ? (
        <section>
          <SectionTitle>More</SectionTitle>
          <Card className="divide-y p-0">
            {[
              { href: "/centers", label: "Evacuation centers", icon: Tent },
              { href: "/prepare", label: "Preparedness guide", icon: BookOpen },
              { href: "/privacy", label: "Privacy notice", icon: ShieldCheck },
            ].map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="flex min-h-12 items-center gap-3 px-4 hover:bg-accent">
                <Icon className="size-5 text-primary" aria-hidden />
                <span className="flex-1 font-medium">{label}</span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      ) : null}

      <section>
        <SectionTitle>Emergency hotlines</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          {HOTLINES.map((h) => (
            <a
              key={h.tel}
              href={`tel:${h.tel}`}
              className="flex min-h-14 items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 text-red-950 hover:bg-red-100"
            >
              <Phone className="size-5 text-red-700" aria-hidden />
              <span>
                <span className="block text-lg font-bold">{h.number}</span>
                <span className="block text-xs">{h.label}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>Security</SectionTitle>
        <Card className="p-4">
          <PasswordForm />
        </Card>
      </section>

      <Button
        variant="outline"
        className="w-full border-red-300 text-red-800 hover:bg-red-50"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true);
          await signOut();
        }}
      >
        <LogOut aria-hidden /> {signingOut ? "Signing out…" : "Sign out"}
      </Button>
    </div>
  );
}
