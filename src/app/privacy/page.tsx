import type { Metadata } from "next";
import { PrivacyScreen } from "@/components/auth/privacy-screen";

export const metadata: Metadata = { title: "Privacy notice" };

export default function Page() {
  return <PrivacyScreen />;
}
