"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/layout/logo";
import { useApp } from "@/components/providers/app-provider";

function PrivacyBody() {
  return (
    <article className="prose-sm max-w-none space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="text-xl font-bold sm:text-2xl">Privacy notice</h1>
      <p className="text-muted-foreground">Effective December 2026</p>
      <p>
        ALERTAYO is a typhoon preparedness, early-warning and incident reporting platform for the barangays of San Pedro,
        Laguna. This notice explains what personal information we collect, why, and how it is protected, in line with the
        Data Privacy Act of 2012 (Republic Act No. 10173).
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: your name, email address, barangay and, if you give it, your mobile number.</li>
        <li>
          Reports you send: the type of incident, description, location (barangay, landmark and, if you allow it, your
          phone&apos;s location), the number of people affected, and any photo you attach.
        </li>
        <li>Technical records needed to run the service, such as sign-in times.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To verify reports, dispatch response teams and contact you about your report.</li>
        <li>To show advisories and evacuation-center information for your barangay.</li>
        <li>To keep a record of disaster response actions for accountability.</li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>Barangay operations staff see reports from their own barangay; city operations see reports city-wide.</li>
        <li>A response team sees only the reports assigned to it, including your name and number so they can reach you.</li>
        <li>
          Other residents never see your name, number or photos. The public map shows verified incidents only as an
          approximate area, without personal details.
        </li>
      </ul>

      <h2>How it is protected</h2>
      <p>
        Information is sent over encrypted connections and stored on access-controlled servers. Photos are kept private and
        are shown only through short-lived links to authorized staff and the person who sent them. Reports saved on your
        phone while offline stay on that phone until they are sent.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Reports and response records are kept for as long as they are needed for disaster response, reporting and audit.
        Account details are kept while your account is active.
      </p>

      <h2>Your rights</h2>
      <p>
        You may access and correct your profile at any time under <strong>My account</strong>. To request a copy or deletion
        of your data, or to raise a concern, contact your barangay operations desk.
      </p>

      <h2>Emergencies</h2>
      <p>
        ALERTAYO does not replace emergency hotlines. For life-threatening emergencies, call <a href="tel:911">911</a>.
      </p>
    </article>
  );
}

export function PrivacyScreen() {
  const { signedIn } = useApp();
  if (signedIn) {
    return (
      <div className="mx-auto max-w-2xl">
        <PrivacyBody />
      </div>
    );
  }
  return (
    <div className="min-h-dvh bg-background pt-[env(safe-area-inset-top)]">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <LogoMark className="size-8" />
          <Wordmark className="mr-auto" />
          <Link href="/login" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary">
            <ArrowLeft className="size-4" aria-hidden /> Sign in
          </Link>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-6 outline-none">
        <PrivacyBody />
      </main>
    </div>
  );
}
