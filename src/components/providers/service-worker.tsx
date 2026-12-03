"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in production builds only. It caches the
 * app shell of previously visited public/resident screens so the reporting
 * form can reopen without a connection. It never caches map tiles.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Offline loading is a progressive enhancement; ignore failures.
    });
  }, []);
  return null;
}
