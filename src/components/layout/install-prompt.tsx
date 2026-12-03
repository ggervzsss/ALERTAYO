"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import { useCallback, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LogoMark } from "./logo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "alertayo.install.dismissed";

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
  };
}

export type InstallState = "installed" | "prompt" | "ios" | "manual" | "unknown";

function readState(): InstallState {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (deferred) return "prompt";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (ios) return "ios";
  return "manual";
}

export function useInstall() {
  const state = useSyncExternalStore(subscribe, readState, () => "unknown" as InstallState);
  const install = useCallback(async () => {
    if (!deferred) return false;
    const ev = deferred;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    deferred = null;
    notify();
    return outcome === "accepted";
  }, []);
  return { state, install };
}

export function InstallInstructions({ state }: { state: InstallState }) {
  if (state === "ios") {
    return (
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>
          Open this page in <strong>Safari</strong>.
        </li>
        <li>
          Tap <Share className="inline size-4 align-text-bottom" aria-label="Share" /> <strong>Share</strong>.
        </li>
        <li>
          Choose <SquarePlus className="inline size-4 align-text-bottom" aria-hidden /> <strong>Add to Home Screen</strong>, then{" "}
          <strong>Add</strong>.
        </li>
      </ol>
    );
  }
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm">
      <li>
        Open this page in <strong>Chrome</strong> (Android) or <strong>Edge</strong>.
      </li>
      <li>
        Open the browser menu <strong>⋮</strong>.
      </li>
      <li>
        Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
      </li>
    </ol>
  );
}

/** A dismissible banner offering to install ALERTAYO on this phone. */
export function InstallBanner({ className }: { className?: string }) {
  const { state, install } = useInstall();
  // Rendered only on the client (the shell waits for the session check), so storage is available.
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [showHelp, setShowHelp] = useState(false);

  if (dismissed || state === "installed" || state === "unknown") return null;
  const isPhone = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  if (state === "manual" && !isPhone) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  return (
    <div className={cn("rounded-xl border border-blue-200 bg-blue-50 p-3", className)}>
      <div className="flex items-start gap-3">
        <LogoMark className="size-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-navy">Install ALERTAYO on your phone</p>
          <p className="text-sm text-muted-foreground">Open it from your home screen, even with a weak connection.</p>
          {showHelp ? (
            <div className="mt-2">
              <InstallInstructions state={state} />
            </div>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {state === "prompt" ? (
              <Button size="sm" onClick={() => void install()}>
                <Download aria-hidden /> Install
              </Button>
            ) : !showHelp ? (
              <Button size="sm" onClick={() => setShowHelp(true)}>
                <Download aria-hidden /> How to install
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={dismiss}>
              Not now
            </Button>
          </div>
        </div>
        <button type="button" onClick={dismiss} className="rounded p-1 text-muted-foreground hover:bg-blue-100" aria-label="Dismiss">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
