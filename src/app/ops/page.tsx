import type { Metadata } from "next";
import { OpsDashboard } from "@/components/ops/ops-dashboard";

export const metadata: Metadata = { title: "Incident inbox" };

export default function Page() {
  return <OpsDashboard />;
}
