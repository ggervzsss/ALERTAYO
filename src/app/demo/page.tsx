import type { Metadata } from "next";
import { DemoScreen } from "@/components/demo/demo-screen";

export const metadata: Metadata = { title: "About this prototype" };

export default function Page() {
  return <DemoScreen />;
}
