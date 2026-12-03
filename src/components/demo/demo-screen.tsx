"use client";

import { PageHeader } from "@/components/common/page-header";
import { NetworkControls, ResetDemoButton, RoleSwitcher } from "@/components/layout/demo-controls";
import { Card } from "@/components/ui/card";
import { PROTOTYPE_NOTICE } from "@/lib/domain/constants";

const STEPS = [
  "Choose “Ana Dela Paz (demo)” (Resident). Select Report, complete the four steps and send. Note the reference number and the message “Received in the demo system — awaiting staff acknowledgment.”",
  "Choose “Rosa Lim (demo)” (Barangay personnel, Demo Barangay A). Open the new report in the inbox, acknowledge it, and set the priority (it can be urgent while still unverified).",
  "Choose “Lea Garcia (demo)” (City personnel). Open the same report and assign “Responder Team Alpha (demo)”.",
  "Choose “Responder Team Alpha (demo)”. Open the assignment, record progress, then mark it completed with a resolution note.",
  "Choose Ana again and open My reports. The timeline shows each step. Staff-only notes are not shown.",
];

const OFFLINE_STEPS = [
  "As Ana, turn on “Simulate offline” and submit a report. It shows “Saved on your device — not yet sent.”",
  "Switch to Rosa (barangay personnel): the report is not in the inbox.",
  "Turn “Simulate offline” off. Pending reports are sent automatically, or use “Send pending reports”.",
  "To see retries: set the failure mode to “Lose the confirmation”, submit, then retry. Only one incident is created.",
];

export function DemoScreen() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="About this prototype" description={PROTOTYPE_NOTICE} />
      <Card className="space-y-2 p-4 text-sm leading-relaxed">
        <h2 className="text-lg font-bold">What this is</h2>
        <p>
          ALERTAYO is an initial prototype of a community-based typhoon preparedness, early-warning dissemination and
          emergency response coordination system for San Pedro, Laguna. Everything runs in this browser: reports, updates,
          advisories and centers are stored in this browser’s IndexedDB. Nothing is sent to any government office, and data
          is not shared across devices or browsers.
        </p>
        <p>
          The workflows, screens and sample data are assumptions to be validated with the City and barangays — they are not
          established local procedures. All names are synthetic, contact details are placeholders, and facilities are fictional.
        </p>
        <p>
          <strong>Demo roles are not authentication.</strong> Anyone using this browser can switch roles. Permissions are
          simulated consistently in the interface and data layer, but they are not a security control.
        </p>
      </Card>
      <Card className="space-y-3 p-4">
        <h2 className="text-lg font-bold">Demonstration sequence</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <h3 className="pt-2 font-bold">Offline reporting</h3>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          {OFFLINE_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-4">
          <RoleSwitcher />
        </Card>
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 font-bold">Connection simulation</h2>
            <NetworkControls />
          </Card>
          <Card className="space-y-2 p-4">
            <h2 className="font-bold">Reset</h2>
            <p className="text-sm text-muted-foreground">Restores the original sample data and clears this device’s pending reports and drafts.</p>
            <ResetDemoButton />
          </Card>
        </div>
      </div>
    </div>
  );
}
