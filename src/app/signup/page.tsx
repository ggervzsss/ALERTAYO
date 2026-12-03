import type { Metadata } from "next";
import { SignupScreen } from "@/components/auth/signup-screen";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return <SignupScreen />;
}
