import { Avatar, type AvatarProps } from "@/components/ui/avatar";
import { cn } from "@/components/ui/cn";
import { REP_COLORS, repColorVar } from "@/components/ui/rep-colors";
import type { PlanRep } from "@/server/types";

type RepLook = Pick<PlanRep, "name" | "color">;

const paletteIdOf = (hex: string) => REP_COLORS.find((color) => color.hex === hex.toLowerCase())?.id;

/** Reps store a light-theme hex. This gives the CSS value that also works in the dark theme. */
export function repCssColor(hex: string): string {
  const id = paletteIdOf(hex);
  // A colour outside the palette belongs to a removed rep, who shows in grey.
  return id ? repColorVar(id) : "var(--fg-3)";
}

export function RepAvatar({ rep, style, ...props }: { rep: RepLook } & Omit<AvatarProps, "name" | "colorId">) {
  return <Avatar name={rep.name} style={{ backgroundColor: repCssColor(rep.color), ...style }} {...props} />;
}

const MAX_STACKED = 4;

/** Overlapping avatars with a count for the ones that do not fit. */
export function AvatarStack({ reps, className }: { reps: readonly (RepLook & { id: string })[]; className?: string }) {
  const hiddenCount = reps.length - MAX_STACKED;
  return (
    <span className={cn("flex items-center -space-x-0.5", className)}>
      {reps.slice(0, MAX_STACKED).map((rep) => (
        <RepAvatar key={rep.id} rep={rep} size="sm" className="ring-2 ring-bg" />
      ))}
      {hiddenCount > 0 ? <span className="pl-3 font-mono text-caption text-fg-3 tabular">+{hiddenCount}</span> : null}
    </span>
  );
}
