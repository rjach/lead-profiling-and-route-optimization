"use client";

import * as React from "react";
import { RoundsLogo } from "@/components/shell/logo";
import { cn } from "@/components/ui/cn";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const LINKS = [
  { href: "#day", label: "Example day" },
  { href: "#how", label: "How it plans" },
  { href: "#scoring", label: "Scoring" },
  { href: "#field", label: "In the field" },
  { href: "#phone", label: "On your phone" },
];

/** Sticky top bar. A hairline appears once the page scrolls, so it separates only when it overlaps. */
export function LandingHeader() {
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 bg-bg transition-shadow duration-fast",
        scrolled && "shadow-[0_1px_0_var(--line)]",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-6 px-5 sm:px-8">
        <a href="#top" aria-label="Rounds, back to top" className="focus-ring rounded-control">
          <RoundsLogo />
        </a>
        <nav aria-label="Sections" className="hidden flex-1 md:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="focus-ring rounded-control px-2.5 py-1.5 text-body text-fg-2 transition-colors duration-quick hover:bg-hover hover:text-fg"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto">
          <Button size="md" variant="secondary" nativeButton={false} render={<Link href="/login" />}>
            Sign in
          </Button>
        </div>
      </div>
    </header>
  );
}
