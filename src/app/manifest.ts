import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ALERTAYO",
    id: "/",
    short_name: "ALERTAYO",
    description:
      "Typhoon advisories, evacuation centers and incident reporting for San Pedro, Laguna.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#1747c5",
    categories: ["utilities", "news"],
    theme_color: "#1747c5",
    lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
