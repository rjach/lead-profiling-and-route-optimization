"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

/** The landing page's main call to action: a link styled as the primary button. */
export function SignInLink() {
  return (
    <Button
      variant="primary"
      size="lg"
      nativeButton={false}
      render={<Link href="/login" />}
      trailingIcon={<ArrowRight strokeWidth={1.5} className="transition-transform duration-quick group-hover/button:translate-x-0.5" />}
    >
      Sign in to Rounds
    </Button>
  );
}
