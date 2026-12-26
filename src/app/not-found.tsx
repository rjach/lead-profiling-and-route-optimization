import type { Metadata } from "next";
import Link from "next/link";
import { RoundsLogo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/components/shell/nav";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-6 py-8">
      <Link href="/" aria-label="Rounds, go to overview" className="focus-ring w-fit rounded-control">
        <RoundsLogo />
      </Link>
      <div className="flex flex-1 flex-col justify-center gap-8 pb-24">
        <svg viewBox="0 0 220 64" className="h-16 w-55 overflow-visible text-fg-3" aria-hidden>
          <path
            d="M8 50C8 26 34 40 44 24S76 6 92 18s6 28 26 28c14 0 20-8 26-14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="1 5"
          />
          <circle cx="8" cy="50" r="4" className="fill-accent" />
          <circle cx="44" cy="24" r="3" className="fill-bg" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="92" cy="18" r="3" className="fill-bg" stroke="currentColor" strokeWidth="1.5" />
          <path d="m150 24 10 10m0-10-10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <div className="flex flex-col gap-2">
          <p className="font-mono text-small text-fg-3">404</p>
          <h1 className="text-display font-semibold text-fg">This stop is not on the route</h1>
          <p className="max-w-[52ch] text-body text-fg-2">
            The page may have been moved or the link may be mistyped. Nothing is lost: your leads, reps and plans are
            where you left them.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <Button variant="primary" className="w-fit" nativeButton={false} render={<Link href="/" />}>
            Back to overview
          </Button>
          <nav aria-label="Screens" className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-body">
            {NAV_ITEMS.filter((item) => item.href !== "/").map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="focus-ring rounded-inner text-fg-2 underline decoration-line-strong underline-offset-4 transition-colors duration-quick hover:text-fg hover:decoration-fg-3"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </main>
  );
}
