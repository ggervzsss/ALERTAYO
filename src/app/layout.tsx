import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoProvider } from "@/components/providers/demo-provider";
import { AppShell } from "@/components/layout/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegistration } from "@/components/providers/service-worker";

export const metadata: Metadata = {
  title: {
    default: "ALERTAYO — Alerto tayo. Aksyon tayo. (Prototype)",
    template: "%s · ALERTAYO (Prototype)",
  },
  description:
    "Prototype of a community-based typhoon preparedness, early-warning dissemination, and emergency response coordination system. All data is simulated.",
  applicationName: "ALERTAYO (Prototype)",
  robots: { index: false, follow: false },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1747c5",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <DemoProvider>
          <AppShell>{children}</AppShell>
          <Toaster />
        </DemoProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
