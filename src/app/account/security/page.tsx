import type { Metadata } from "next";
import { SecurityScreen } from "@/components/auth/account-screen";

export const metadata: Metadata = { title: "Password and security" };

export default function Page() {
  return <SecurityScreen />;
}
