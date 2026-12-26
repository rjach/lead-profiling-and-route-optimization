import { cn } from "@/components/ui/cn";

/**
 * The Rounds mark: a route that leaves the office, loops through its stops and comes back.
 * Drawn on a 24px grid with a 1.75 stroke so it sits with the lucide icons beside it.
 */
export function RoundsMark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={cn("size-6 shrink-0", className)} aria-hidden {...props}>
      <path
        d="M5 18.5V9.75a5.75 5.75 0 0 1 11.5 0c0 3.2-2.55 5.5-5.4 5.5-2.2 0-3.6-1.5-3.6-3.2 0-1.7 1.35-2.95 3-2.95 1.4 0 2.4.95 2.4 2.1M13.2 14.9l5.8 3.6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5" cy="18.5" r="1.9" fill="currentColor" />
      <circle cx="19" cy="18.5" r="1.9" className="fill-accent" />
    </svg>
  );
}

/** Mark plus wordmark, for places with room (404 page, sign-in). */
export function RoundsLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-fg", className)}>
      <RoundsMark />
      <span className="text-title font-semibold tracking-[-0.02em]" translate="no">
        Rounds
      </span>
    </span>
  );
}
