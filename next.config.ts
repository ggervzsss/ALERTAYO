import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
