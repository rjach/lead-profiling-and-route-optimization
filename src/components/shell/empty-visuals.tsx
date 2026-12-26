import { cn } from "@/components/ui/cn";

/*
 * Small line drawings for first-use empty states. One style: 1.5 stroke in the muted text colour,
 * the accent for the one thing the screen is about, rep colours where reps are the subject.
 */
const frame = "h-16 w-28 overflow-visible";
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A day's route: out from the office, through its stops, back again. */
export function RouteSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 64" className={cn(frame, className)} aria-hidden>
      <path {...stroke} strokeDasharray="1 5" d="M10 52C10 30 30 40 36 26S56 8 68 18s2 26 16 26 18-10 18-22" />
      <circle cx="10" cy="52" r="4" className="fill-accent" />
      <circle {...stroke} cx="36" cy="26" r="3" className="fill-bg" />
      <circle {...stroke} cx="68" cy="18" r="3" className="fill-bg" />
      <circle {...stroke} cx="84" cy="44" r="3" className="fill-bg" />
      <circle {...stroke} cx="102" cy="22" r="3" className="fill-bg" />
    </svg>
  );
}

/** Leads scattered inside the search radius around the office. */
export function RadiusSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 64" className={cn(frame, className)} aria-hidden>
      <circle {...stroke} strokeDasharray="1 5" cx="40" cy="32" r="29" />
      <circle cx="40" cy="32" r="4" className="fill-accent" />
      <circle {...stroke} cx="24" cy="20" r="2.5" />
      <circle {...stroke} cx="55" cy="16" r="2.5" />
      <circle {...stroke} cx="58" cy="42" r="2.5" />
      <circle {...stroke} cx="27" cy="47" r="2.5" />
      <path {...stroke} d="M84 22h22M84 32h16M84 42h20" opacity="0.6" />
    </svg>
  );
}

/** Three reps, each with their own colour. */
export function RepsSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 64" className={cn(frame, className)} aria-hidden>
      <circle cx="22" cy="32" r="14" fill="var(--rep-teal)" />
      <circle cx="50" cy="32" r="14" fill="var(--rep-clay)" className="stroke-bg" strokeWidth="3" />
      <circle cx="78" cy="32" r="14" fill="var(--rep-indigo)" className="stroke-bg" strokeWidth="3" />
      <circle {...stroke} strokeDasharray="1 5" cx="100" cy="32" r="8" />
    </svg>
  );
}

/** A working week with a few visits placed. */
export function WeekSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 64" className={cn(frame, className)} aria-hidden>
      <path {...stroke} opacity="0.5" d="M6 8v50M28 8v50M50 8v50M72 8v50M94 8v50" strokeDasharray="1 5" />
      <rect x="9" y="12" width="16" height="12" rx="3" fill="var(--rep-teal)" />
      <rect x="9" y="28" width="16" height="18" rx="3" fill="var(--rep-clay)" />
      <rect x="31" y="18" width="16" height="14" rx="3" fill="var(--rep-indigo)" />
      <rect x="53" y="12" width="16" height="20" rx="3" fill="var(--rep-teal)" />
      <rect x="53" y="36" width="16" height="10" rx="3" fill="var(--rep-indigo)" />
      <rect {...stroke} x="75" y="22" width="16" height="16" rx="3" strokeDasharray="1 5" />
    </svg>
  );
}

/** Rules that can be tuned. */
export function RulesSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 64" className={cn(frame, className)} aria-hidden>
      <path {...stroke} opacity="0.5" d="M8 16h96M8 32h96M8 48h96" />
      <circle cx="38" cy="16" r="5" className="fill-accent" />
      <circle {...stroke} cx="74" cy="32" r="5" className="fill-bg" />
      <circle {...stroke} cx="52" cy="48" r="5" className="fill-bg" />
    </svg>
  );
}
