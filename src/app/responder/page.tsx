import type { Metadata } from "next";
import { ResponderScreen } from "@/components/responder/responder-screen";

export const metadata: Metadata = { title: "My assignments" };

export default function Page() {
  return <ResponderScreen />;
}
