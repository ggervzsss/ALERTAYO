import type { Metadata } from "next";
import { OpsCentersScreen } from "@/components/centers/ops-centers-screen";

export const metadata: Metadata = { title: "Manage centers" };

export default function Page() {
  return <OpsCentersScreen />;
}
