import Link from "next/link";
import { Phone } from "lucide-react";
import { Isobars } from "@/components/layout/isobars";
import { LogoMark, Wordmark } from "@/components/layout/logo";
import { EMERGENCY_NOTICE, TAGLINE } from "@/lib/domain/constants";

/** Full-screen frame for the sign-in and sign-up pages. */
export function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-primary pt-[env(safe-area-inset-top)]">
      <Isobars className="absolute inset-0 -z-10 size-full" />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md flex-1 px-4 pt-10 pb-8 outline-none">
        <div className="mb-6 flex items-center gap-3 text-white">
          <LogoMark className="size-14 drop-shadow-md" />
          <div>
            <Wordmark light className="[&>span]:text-2xl" />
            <p className="text-sm text-blue-100">{TAGLINE}</p>
          </div>
        </div>
        <div className="glass-card rounded-2xl border p-5 sm:p-6">
          <h1 className="text-xl font-bold">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
          <div className="mt-5">{children}</div>
        </div>
        <a
          href="tel:911"
          className="mt-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-950 hover:bg-red-100"
        >
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
            <Phone className="size-4" aria-hidden />
          </span>
          <span>
            <strong>{EMERGENCY_NOTICE}</strong>
            <span className="block text-red-900/80">Tap to call 911.</span>
          </span>
        </a>
        <p className="mt-6 text-center text-xs text-blue-100">
          San Pedro, Laguna ·{" "}
          <Link href="/privacy" className="underline">
            Privacy notice
          </Link>
        </p>
      </main>
    </div>
  );
}
