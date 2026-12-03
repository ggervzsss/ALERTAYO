import type { Metadata } from "next";
import { CentersScreen } from "@/components/centers/centers-screen";

export const metadata: Metadata = { title: "Evacuation centers" };

export default function Page() {
  return <CentersScreen />;
}
