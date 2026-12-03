import type { Metadata } from "next";
import { DeskScreen } from "@/components/ops/desk-screen";

export const metadata: Metadata = { title: "Assistance desk" };

export default function Page() {
  return <DeskScreen />;
}
