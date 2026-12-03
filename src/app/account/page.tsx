import type { Metadata } from "next";
import { AccountScreen } from "@/components/auth/account-screen";

export const metadata: Metadata = { title: "My account" };

export default function Page() {
  return <AccountScreen />;
}
