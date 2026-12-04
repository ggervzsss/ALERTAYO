"use client";

import Link from "next/link";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/common/field";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { BARANGAYS } from "@/lib/domain/constants";
import { errorMessage, ValidationError } from "@/lib/domain/errors";
import { AuthFrame } from "./auth-frame";
import { PasswordInput } from "./password-input";

type Errors = Partial<Record<"fullName" | "email" | "phone" | "barangayId" | "password" | "confirm" | "consent", string>>;

export function SignupScreen() {
  const { backend, signIn, online } = useApp();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", barangayId: "", password: "", confirm: "" });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate(): Errors {
    const e: Errors = {};
    if (form.fullName.trim().length < 2) e.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) e.email = "Enter a valid email address.";
    if (!form.phone.trim()) e.phone = "Enter your mobile number.";
    else if (!/^[0-9+() -]{7,20}$/.test(form.phone.trim())) e.phone = "Enter a valid mobile number.";
    if (!form.barangayId) e.barangayId = "Choose your barangay.";
    if (form.password.length < 8) e.password = "Use at least 8 characters.";
    if (form.confirm !== form.password) e.confirm = "Passwords do not match.";
    if (!consent) e.consent = "Please agree to the privacy notice to continue.";
    return e;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      setFormError("Please check the highlighted fields.");
      return;
    }
    if (!online) {
      setFormError("You're offline. Connect to the internet to create an account.");
      return;
    }
    setBusy(true);
    try {
      await backend.signUp({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        barangayId: form.barangayId,
        password: form.password,
        consent,
      });
      await signIn(form.email, form.password);
      toast.success("Welcome to ALERTAYO! Your account is ready.");
    } catch (err) {
      if (err instanceof ValidationError) setErrors(err.fieldErrors as Errors);
      setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Create a resident account" subtitle="For residents of San Pedro, Laguna. It takes less than a minute.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formError ? (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-950">
            {formError}
          </p>
        ) : null}
        <Field label="Full name" error={errors.fullName}>
          {(p) => <Input {...p} autoComplete="name" value={form.fullName} onChange={set("fullName")} />}
        </Field>
        <Field label="Barangay" error={errors.barangayId} hint="Advisories and reports are matched to your barangay.">
          {(p) => (
            <NativeSelect {...p} value={form.barangayId} onChange={set("barangayId")}>
              <option value="">Choose your barangay…</option>
              {BARANGAYS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Field label="Mobile number" error={errors.phone} hint="So responders can call you back about your reports.">
          {(p) => (
            <Input {...p} type="tel" inputMode="tel" autoComplete="tel" placeholder="09XX XXX XXXX" value={form.phone} onChange={set("phone")} />
          )}
        </Field>
        <Field label="Email" error={errors.email}>
          {(p) => (
            <Input {...p} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={form.email} onChange={set("email")} />
          )}
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters.">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={set("password")} />}
        </Field>
        <Field label="Confirm password" error={errors.confirm}>
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />}
        </Field>
        <div className="space-y-1">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
              aria-invalid={errors.consent ? true : undefined}
            />
            <span>
              I have read the{" "}
              <Link href="/privacy" target="_blank" className="font-semibold text-primary underline">
                privacy notice
              </Link>{" "}
              and agree that my name, contact details and reports are used for disaster response, as described there.
            </span>
          </label>
          {errors.consent ? <p className="text-sm font-medium text-red-800">{errors.consent}</p> : null}
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          <UserPlus aria-hidden /> {busy ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary underline">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
