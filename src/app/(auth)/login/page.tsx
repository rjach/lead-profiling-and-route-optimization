import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/auth-layout";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return <AuthLayout mode="signin" title="Sign in to Rounds" lede="Use the work email and password you signed up with." />;
}
