"use client";

import Link from "next/link";
import { LogIn } from "lucide-react";
import { useState } from "react";
import { Field } from "@/components/common/field";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/domain/errors";
import { AuthFrame } from "./auth-frame";
import { PasswordInput } from "./password-input";

export function LoginScreen() {
  const { signIn, online } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!online) {
      setError("You're offline. Connect to the internet to sign in.");
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
      // The app shell sends you to your home screen.
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Sign in" subtitle="Typhoon advisories, evacuation centers and incident reporting for San Pedro, Laguna.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-950">
            {error}
          </p>
        ) : null}
        <Field label="Email">
          {(p) => (
            <Input
              {...p}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Field label="Password">
          {(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          <LogIn aria-hidden /> {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to ALERTAYO?{" "}
        <Link href="/signup" className="font-semibold text-primary underline">
          Create a resident account
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Barangay, city and response-team accounts are issued by City Operations.
      </p>
    </AuthFrame>
  );
}
