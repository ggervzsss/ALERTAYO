import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

/**
 * This machine's LAN IPv4 addresses (e.g. 192.168.1.114), so a phone on the
 * same Wi-Fi can open the dev server at http://<laptop-ip>:3000. Next.js blocks
 * dev assets and hot reload for origins it doesn't know. Read when the dev
 * server starts, so a new DHCP address only needs a restart. Extra hosts (a
 * tunnel, a .local name) can be added with DEV_ORIGINS=host1,host2.
 */
function lanDevOrigins(): string[] {
  const lan = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal)
    .map((a) => a!.address);
  const extra = (process.env.DEV_ORIGINS ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  return [...new Set([...lan, ...extra])];
}

const nextConfig: NextConfig = {
  // The Playwright suite builds into its own folder (NEXT_DIST_DIR=.next-e2e)
  // with the local Supabase stack's keys, so it never touches .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  allowedDevOrigins: lanDevOrigins(),
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Every route sits behind the client-side auth gate in AppShell, which
    // renders a splash (not the page) until the browser session is known. The
    // server can never render a page segment, so implicit instant-navigation
    // validation reports each one as an "unrendered segment". Only validate
    // segments that opt in with `export const instant = true`.
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
