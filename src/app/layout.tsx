import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegistration } from "@/components/providers/service-worker";

export const metadata: Metadata = {
  title: {
    default: "ALERTAYO — Alerto tayo. Aksyon tayo.",
    template: "%s · ALERTAYO",
  },
  description:
    "Typhoon preparedness, advisories and incident reporting for San Pedro, Laguna.",
  applicationName: "ALERTAYO",
  appleWebApp: { capable: true, title: "ALERTAYO", statusBarStyle: "default" },
  robots: { index: false, follow: false },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1747c5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <AppProvider>
          <AppShell>{children}</AppShell>
          <Toaster />
          <ServiceWorkerRegistration />
        </AppProvider>
      </body>
    </html>
  );
}
