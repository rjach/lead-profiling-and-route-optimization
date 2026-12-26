import * as React from "react";
import { cn } from "./cn";

/** A placeholder block. Size it with classes so it matches the real content: `h-4 w-32`. */
export function Skeleton({ className, ...props }: React.ComponentProps<"span">) {
  return <span aria-hidden className={cn("block animate-skeleton rounded-inner bg-fill-2", className)} {...props} />;
}

const LAST_LINE_WIDTH = "62%";

/** Lines of placeholder text. The last line is shorter, like a real paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          className="h-3"
          style={{ width: index === lines - 1 && lines > 1 ? LAST_LINE_WIDTH : "100%" }}
        />
      ))}
    </span>
  );
}

export interface SkeletonRevealProps {
  /** While true the skeleton shows. */
  loading: boolean;
  /** Placeholder with the same shape as the content. */
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Swaps a skeleton for loaded content with a short cross-fade and cross-blur,
 * so content does not snap in. Sets `aria-busy` while loading.
 */
export function SkeletonReveal({ loading, skeleton, children, className }: SkeletonRevealProps) {
  return (
    <div aria-busy={loading} className={className}>
      {loading ? (
        skeleton
      ) : (
        <div className="motion-move transition-[opacity,filter] duration-slow ease-in-out starting:opacity-0 starting:blur-[2px]">
          {children}
        </div>
      )}
    </div>
  );
}
