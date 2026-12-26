import { cn } from "@/components/ui/cn";

/** A quiet street pattern in the map's place while Leaflet loads. */
export function LeadMapSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative h-full w-full overflow-hidden bg-bg-subtle", className)}>
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full animate-skeleton stroke-fill-2"
        fill="none"
        strokeLinecap="round"
      >
        <path strokeWidth="9" d="M-10 210C70 190 120 230 200 170S330 90 410 100M150 -10C160 80 130 130 176 186S210 270 200 310" />
        <path strokeWidth="4" d="M-10 90 150 74M60 -10 84 206M176 186 330 310M262 -10 282 122M282 122 300 230 410 220M84 206 60 310" />
      </svg>
    </div>
  );
}
