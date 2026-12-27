import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/auth-layout";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthLayout
      mode="signup"
      title="Create your account"
      lede="Use your work email. Your team's owner decides which addresses can join."
    />
  );
}
