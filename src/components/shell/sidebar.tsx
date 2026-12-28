"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft, Search } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip } from "@/components/ui/tooltip";
import { AccountMenu, useSessionUser } from "./account-menu";
import { RoundsMark } from "./logo";
import { isNavItemActive, navItemsFor } from "./nav";
import { useShellStore } from "./shell-store";
import { ThemeIcon, useThemeToggle } from "./theme-switch";
import { useModKey } from "./use-mod-key";

/*
 * Geometry that keeps icons still when the sidebar folds: rows are inset 8px and padded 12px,
 * so a 16px icon is centred on the 56px rail (8 + 12 + 8 = 28) in both states.
 */
const rowClass = cn(
  "group/row focus-ring relative mx-2 flex h-8 shrink-0 items-center gap-2.5 rounded-control pl-3 pr-2 text-body font-medium whitespace-nowrap text-fg-2",
  "transition-colors duration-quick hover:bg-hover hover:text-fg active:bg-press",
);
/** In the phone drawer rows grow to 44px touch targets. */
const touchRowClass = "h-11 text-title";

interface SidebarBodyProps {
  /** `rail` behaviour (tooltips, hidden labels) applies only to the desktop sidebar. */
  variant: "desktop" | "drawer";
  /** Called after a navigation link is activated, to close the phone drawer. */
  onNavigate?: () => void;
}

function Label({ children, variant }: { children: React.ReactNode; variant: SidebarBodyProps["variant"] }) {
  return <span className={cn("min-w-0 flex-1 truncate text-left", variant === "desktop" && "shell-label")}>{children}</span>;
}


function NavLinks({ variant, onNavigate, pathname }: SidebarBodyProps & { pathname: string | null }) {
  const collapsed = useShellStore((state) => state.sidebarCollapsed);
  const user = useSessionUser();
  const showTooltips = variant === "desktop" && collapsed;
  if (!user) return null;
  return (
    <ul className="flex flex-col gap-0.5">
      {navItemsFor(user.role).map((item) => {
        const active = isNavItemActive(item.href, pathname);
        return (
          <li key={item.href} className="flex flex-col">
            <Tooltip content={item.label} side="right" sideOffset={10} disabled={!showTooltips}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
                className={cn(rowClass, variant === "drawer" && touchRowClass, active && "bg-fill text-fg hover:bg-fill")}
              >
                <item.icon className={cn("size-4 shrink-0", active ? "text-fg" : "text-fg-3 group-hover/row:text-fg-2")} aria-hidden />
                <Label variant={variant}>{item.label}</Label>
              </Link>
            </Tooltip>
          </li>
        );
      })}
    </ul>
  );
}

function CurrentNavLinks(props: SidebarBodyProps) {
  return <NavLinks {...props} pathname={usePathname()} />;
}

/** Blank rows while the session loads, so a rep never sees admin screens flash past. */
function NavSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-0.5">
      {[0, 1, 2].map((row) => (
        <div key={row} className={cn(rowClass, "pointer-events-none")} />
      ))}
    </div>
  );
}

/** Everything inside the sidebar. Shared by the docked desktop sidebar and the phone drawer. */
export function SidebarBody({ variant, onNavigate }: SidebarBodyProps) {
  const collapsed = useShellStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useShellStore((state) => state.toggleSidebar);
  const setPaletteOpen = useShellStore((state) => state.setPaletteOpen);
  const { toggle: toggleTheme } = useThemeToggle();
  const modKey = useModKey();
  const isRail = variant === "desktop" && collapsed;
  const touch = variant === "drawer" && touchRowClass;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <Link
        href="/"
        onClick={onNavigate}
        aria-label="Rounds, go to overview"
        className="focus-ring mx-2 mt-2 flex h-9 shrink-0 items-center gap-2 rounded-control pl-2 text-fg"
      >
        <RoundsMark />
        <span className={cn("text-title font-semibold tracking-[-0.02em]", variant === "desktop" && "shell-label")} translate="no">
          Rounds
        </span>
      </Link>

      <div className="mt-3 flex flex-col">
        <Tooltip content="Search and commands" shortcut={[modKey, "K"]} side="right" sideOffset={10} disabled={!isRail}>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setPaletteOpen(true);
            }}
            className={cn(rowClass, touch, "text-fg-3")}
          >
            <Search className="size-4 shrink-0" aria-hidden />
            <Label variant={variant}>Search</Label>
            <span className={cn("flex items-center gap-0.5", variant === "desktop" ? "shell-label" : "hidden")} aria-hidden>
              <Kbd>{modKey}</Kbd>
              <Kbd>K</Kbd>
            </span>
          </button>
        </Tooltip>
      </div>

      <nav aria-label="Main" className="mt-2 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain pt-1 pb-2">
        {/* Waits for the session, which decides the links, and for the pathname on dynamic routes. */}
        <React.Suspense fallback={<NavSkeleton />}>
          <CurrentNavLinks variant={variant} onNavigate={onNavigate} />
        </React.Suspense>
      </nav>

      <div className="flex shrink-0 flex-col gap-0.5 pb-2">
        <AccountMenu variant={variant} rowClassName={cn(rowClass, touch)} />
        <Tooltip content="Switch theme" side="right" sideOffset={10} disabled={!isRail}>
          <button type="button" onClick={toggleTheme} className={cn(rowClass, touch)}>
            <ThemeIcon className="flex size-4 shrink-0 text-fg-3 group-hover/row:text-fg-2" />
            <Label variant={variant}>
              <span className="dark:hidden">Dark theme</span>
              <span className="hidden dark:inline">Light theme</span>
            </Label>
          </button>
        </Tooltip>
        {variant === "desktop" ? (
          <Tooltip
            content={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            shortcut={[modKey, "B"]}
            side="right"
            sideOffset={10}
          >
            <button
              type="button"
              onClick={() => toggleSidebar()}
              aria-expanded={!collapsed}
              aria-controls="shell-sidebar"
              className={rowClass}
            >
              <PanelLeft className="size-4 shrink-0 text-fg-3 group-hover/row:text-fg-2" aria-hidden />
              <Label variant={variant}>Collapse sidebar</Label>
            </button>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
}
