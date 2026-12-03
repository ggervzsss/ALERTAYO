import type { Metadata } from "next";
import { MyReportsScreen } from "@/components/incidents/my-reports-screen";

export const metadata: Metadata = { title: "My reports" };

export default function Page() {
  return <MyReportsScreen />;
}
