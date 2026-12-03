"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw, Send, Settings2, UserRound, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useDemo } from "@/components/providers/demo-provider";
import { FAILURE_MODE_LABELS, type FailureMode } from "@/lib/data/network";
import { ROLE_LABELS } from "@/lib/domain/constants";
import { errorMessage } from "@/lib/domain/errors";
import { PERSONAS } from "@/lib/fixtures/personas";
import { homeForRole } from "./nav-config";

export function RoleSwitcher({ onSwitched }: { onSwitched?: () => void }) {
  const { persona, setPersonaId } = useDemo();
  const router = useRouter();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold">Demo role</legend>
      <p className="text-xs text-muted-foreground">
        Not real sign-in. Anyone using this browser can switch roles; permissions are only simulated.
      </p>
      <div className="grid gap-1.5">
        {PERSONAS.map((p) => {
          const checked = p.id === persona.id;
          return (
            <label
              key={p.id}
              className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-2.5 has-[:checked]:border-primary has-[:checked]:bg-blue-50 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name="demo-role"
                value={p.id}
                checked={checked}
                onChange={() => {
                  setPersonaId(p.id);
                  router.push(homeForRole(p.role));
                  toast.success(`Now viewing as ${p.name}`);
                  onSwitched?.();
                }}
                className="mt-1 size-4 accent-[var(--primary)]"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{p.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {ROLE_LABELS[p.role]}
                  {p.title && p.role !== "public" ? ` · ${p.title.split("·").slice(1).join("·").trim() || p.title}` : ""}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function NetworkControls() {
  const { settings, setSimulateOffline, setFailureMode, browserOnline } = useDemo();
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Label htmlFor="simulate-offline" className="flex items-center gap-2">
            <WifiOff className="size-4" aria-hidden /> Simulate offline
          </Label>
          <p className="mt-1 text-xs text-muted-foreground">
            New reports are saved on this device and sent when you turn this off. Only affects the demo system, not
            map tiles.
          </p>
          {!browserOnline ? (
            <p className="mt-1 text-xs font-semibold text-orange-900">This browser is actually offline right now.</p>
          ) : null}
        </div>
        <Switch id="simulate-offline" checked={settings.simulateOffline} onCheckedChange={setSimulateOffline} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="failure-mode">Simulated submission failure</Label>
        <NativeSelect
          id="failure-mode"
          value={settings.failureMode}
          onChange={(e) => setFailureMode(e.target.value as FailureMode)}
          aria-describedby="failure-mode-help"
        >
          {(Object.keys(FAILURE_MODE_LABELS) as FailureMode[]).map((m) => (
            <option key={m} value={m}>
              {FAILURE_MODE_LABELS[m].label}
            </option>
          ))}
        </NativeSelect>
        <p id="failure-mode-help" className="text-xs text-muted-foreground">
          {FAILURE_MODE_LABELS[settings.failureMode].help} Stays on until you change it.
        </p>
      </div>
    </div>
  );
}

export function ResetDemoButton() {
  const { resetDemo } = useDemo();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full border-red-300 text-red-800 hover:bg-red-50">
          <RotateCcw aria-hidden /> Reset demo data
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes every report, update, advisory and center change made in this browser — including pending
            reports and drafts saved on this device — and restores the original sample data. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await resetDemo();
                toast.success("Demo data reset to the original sample data.");
                router.refresh();
              } catch (err) {
                toast.error(`Reset failed: ${errorMessage(err)}`);
              } finally {
                setBusy(false);
              }
            }}
          >
            Reset demo data
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function DemoControlsSheet() {
  const { persona, devicePendingCount, flushPending, flushing, online, hydrated } = useDemo();
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="min-h-9 gap-1.5" aria-label={`Demo controls. Current demo role: ${persona.name}`}>
          <UserRound aria-hidden />
          <span className="max-w-[9rem] truncate sm:max-w-[14rem]">
            {hydrated ? <span className="hidden sm:inline">Demo role: </span> : null}
            {hydrated ? persona.name.replace(" (demo)", "") : "Demo role"}
          </span>
          <Settings2 aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Demo controls</SheetTitle>
          <SheetDescription>Everything here is simulated and stays in this browser.</SheetDescription>
        </SheetHeader>
        <RoleSwitcher onSwitched={() => setOpen(false)} />
        <Separator />
        <NetworkControls />
        <Separator />
        <div className="space-y-2">
          <p className="text-sm font-semibold">Pending on this device: {devicePendingCount}</p>
          <Button
            className="w-full"
            variant="secondary"
            disabled={flushing || devicePendingCount === 0}
            onClick={() => flushPending()}
          >
            <Send aria-hidden /> {flushing ? "Sending…" : "Send pending reports"}
          </Button>
          {!online && devicePendingCount > 0 ? (
            <p className="text-xs text-muted-foreground">You are offline in the demo; reports will stay on this device.</p>
          ) : null}
        </div>
        <Separator />
        <ResetDemoButton />
        <Link href="/demo" onClick={() => setOpen(false)} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
          About this prototype and how to run the demo
        </Link>
      </SheetContent>
    </Sheet>
  );
}
