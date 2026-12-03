import type { Metadata } from "next";
import { OpsDashboard } from "@/components/ops/ops-dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return <OpsDashboard />;
}
