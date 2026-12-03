import type { Metadata } from "next";
import { OpsAdvisoriesScreen } from "@/components/advisories/ops-advisories-screen";

export const metadata: Metadata = { title: "Manage advisories" };

export default function Page() {
  return <OpsAdvisoriesScreen />;
}
