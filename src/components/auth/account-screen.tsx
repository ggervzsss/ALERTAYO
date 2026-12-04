"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronRight, KeyRound, LogOut, Phone, Save, ShieldCheck, Smartphone, UserRoundPen } from "lucide-react";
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
import { barangayName, BARANGAYS, ROLE_LABELS } from "@/lib/domain/constants";
import { errorMessage, ValidationError } from "@/lib/domain/errors";
import { PasswordInput } from "./password-input";

function ProfileForm() {
  const router = useRouter();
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
      router.push("/account");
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
  const router = useRouter();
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
      router.push("/account");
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
      <Button type="submit" disabled={busy || !online}>
        <KeyRound aria-hidden /> {busy ? "Changing…" : "Change password"}
      </Button>
      {!online ? <p className="text-sm text-muted-foreground">Connect to the internet to change your password.</p> : null}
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

function Initials({ name }: { name: string }) {
  return (
    <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
      {name
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()}
    </span>
  );
}

function LinkList({ items }: { items: { href: string; label: string; hint?: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }[] }) {
  return (
    <Card className="divide-y p-0">
      {items.map(({ href, label, hint, icon: Icon }) => (
        <Link key={href} href={href} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-accent">
          <Icon className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{label}</span>
            {hint ? <span className="block truncate text-sm text-muted-foreground">{hint}</span> : null}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ))}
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

      <Card className="space-y-3 p-4">
        <div className="flex items-center gap-4">
          <Initials name={persona.name} />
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
        </div>
        <p className="flex items-center gap-2 border-t pt-3 text-sm">
          <Phone className="size-4 text-muted-foreground" aria-hidden />
          {persona.phone ? persona.phone : <span className="text-muted-foreground">No mobile number yet</span>}
        </p>
      </Card>

      <section>
        <SectionTitle>Settings</SectionTitle>
        <LinkList
          items={[
            { href: "/account/profile", label: "Edit profile", hint: "Name, mobile number and barangay", icon: UserRoundPen },
            { href: "/account/security", label: "Password and security", hint: "Change your password", icon: KeyRound },
          ]}
        />
      </section>

      {!staff ? <InstallCard /> : null}

      {persona.role === "resident" ? (
        <section>
          <SectionTitle>More</SectionTitle>
          <LinkList
            items={[
              { href: "/prepare", label: "Preparedness guide", icon: BookOpen },
              { href: "/privacy", label: "Privacy notice", icon: ShieldCheck },
            ]}
          />
        </section>
      ) : null}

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

export function EditProfileScreen() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Edit profile" description="Responders and operations use these details to reach you." backHref="/account" backLabel="My account" />
      <Card className="p-4">
        <ProfileForm />
      </Card>
    </div>
  );
}

export function SecurityScreen() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Password and security" description="Choose a new password for signing in to ALERTAYO." backHref="/account" backLabel="My account" />
      <Card className="p-4">
        <PasswordForm />
      </Card>
    </div>
  );
}
