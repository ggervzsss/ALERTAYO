import type { Metadata } from "next";
import { AccountsScreen } from "@/components/admin/accounts-screen";

export const metadata: Metadata = { title: "Staff accounts" };

export default function Page() {
  return <AccountsScreen />;
}
