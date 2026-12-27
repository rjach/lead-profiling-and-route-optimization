import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/auth-layout";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthLayout
      mode="signup"
      title="Create your account"
      lede="You get your own team with no leads yet. Set your office, then Rounds finds businesses around it."
    />
  );
}
