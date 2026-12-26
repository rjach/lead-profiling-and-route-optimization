"use client";

import * as React from "react";
import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { cn } from "./cn";

/** Page-level sections. Keep the active tab in the URL when the screen can be linked to. */
export function Tabs({ className, ...props }: React.ComponentProps<typeof BaseTabs.Root>) {
  return <BaseTabs.Root className={cn("flex flex-col", className)} {...props} />;
}

/** The row of tabs with the sliding underline. */
export function TabsList({ className, children, ...props }: React.ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List className={cn("relative flex gap-5 overflow-x-auto", className)} {...props}>
      {children}
      <BaseTabs.Indicator className="motion-move absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-fg transition-[translate,width] duration-fast ease-out" />
    </BaseTabs.List>
  );
}

export interface TabProps extends React.ComponentProps<typeof BaseTabs.Tab> {
  /** Plain muted number after the label. */
  count?: number;
}

export function Tab({ className, children, count, ...props }: TabProps) {
  return (
    <BaseTabs.Tab
      className={cn(
        "flex h-9 shrink-0 items-center gap-1.5 text-body font-medium whitespace-nowrap text-fg-3 outline-none transition-colors duration-quick max-md:h-11",
        "hover:not-data-disabled:text-fg data-active:text-fg data-disabled:cursor-not-allowed data-disabled:text-fg-disabled",
        "focus-visible:rounded-inner focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      {children}
      {count !== undefined ? <span className="font-mono text-caption font-normal text-fg-3 tabular">{count}</span> : null}
    </BaseTabs.Tab>
  );
}

export function TabsPanel({ className, ...props }: React.ComponentProps<typeof BaseTabs.Panel>) {
  return <BaseTabs.Panel className={cn("pt-4 outline-none focus-visible:rounded-inner focus-visible:outline-2 focus-visible:outline-ring", className)} {...props} />;
}
