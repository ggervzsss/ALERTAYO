import type { Metadata } from "next";
import { AdvisoriesScreen } from "@/components/advisories/advisories-screen";

export const metadata: Metadata = { title: "Advisories" };

export default function Page() {
  return <AdvisoriesScreen />;
}
