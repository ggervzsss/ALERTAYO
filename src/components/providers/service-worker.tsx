"use client";

import { useEffect } from "react";
import { useApp } from "./app-provider";

const WARM_PATHS: Record<string, string[]> = {
  resident: ["/", "/report", "/my-reports", "/advisories", "/centers", "/prepare", "/account"],
  responder: ["/responder", "/advisories", "/centers", "/prepare", "/account"],
  barangay: ["/admin"],
  city: ["/admin"],
};

/**
 * Registers the service worker (production builds only). After sign-in it asks
 * the worker to store the screens this account uses, so the app — including the
 * report form — opens without a connection. Map tiles are never stored.
 */
export function ServiceWorkerRegistration() {
  const { ready, signedIn, persona } = useApp();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Offline support is a progressive enhancement; ignore failures.
    });
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!ready || !signedIn || !("serviceWorker" in navigator) || !navigator.onLine) return;
    const paths = WARM_PATHS[persona.role];
    if (!paths) return;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.ready
        .then((reg) => reg.active?.postMessage({ type: "warm", paths }))
        .catch(() => {});
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [ready, signedIn, persona.role]);

  return null;
}
