"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, Menu } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { useShellStore } from "./shell-store";

export interface Crumb {
  label: string;
  /** Omit on the current page. */
  href?: string;
}

export interface PageHeaderProps {
  /** The page title. Rendered as the page's one h1. */
  title: React.ReactNode;
  /** Parents of this page, outermost first: `[{ label: "Plans", href: "/plans" }]`. */
  breadcrumb?: readonly Crumb[];
  /** Controls at the right end: one primary button at most, the rest secondary or in a menu. */
  actions?: React.ReactNode;
  /** Small extra beside the title, for example a count or a status badge. */
  meta?: React.ReactNode;
  className?: string;
}

/**
 * The top bar of a screen. Render it first inside the page; it holds the title, the breadcrumb and
 * the actions, and on phones the button that opens the navigation.
 */
export function PageHeader({ title, breadcrumb, actions, meta, className }: PageHeaderProps) {
  const setMobileNavOpen = useShellStore((state) => state.setMobileNavOpen);
  return (
    <header
      className={cn(
        "@container/topbar flex h-(--topbar-h) shrink-0 items-center gap-2 px-3 md:px-6",
        className,
      )}
    >
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setMobileNavOpen(true)}
        className="focus-ring -ml-1 flex size-11 shrink-0 items-center justify-center rounded-control text-fg-2 transition-colors duration-quick hover:bg-hover active:bg-press md:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {breadcrumb?.length ? (
          <nav aria-label="Breadcrumb" className="hidden min-w-0 shrink items-center sm:flex">
            <ol className="flex min-w-0 items-center gap-1 text-body text-fg-3">
              {breadcrumb.map((crumb) => (
                <li key={crumb.label} className="flex min-w-0 items-center gap-1">
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="focus-ring -mx-1 truncate rounded-inner px-1 transition-colors duration-quick hover:text-fg"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="truncate">{crumb.label}</span>
                  )}
                  <ChevronRight className="size-3.5 shrink-0 text-fg-disabled" aria-hidden />
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <h1 className="min-w-0 truncate text-body font-semibold text-fg">{title}</h1>
        {meta ? <div className="flex shrink-0 items-center gap-2 text-small text-fg-3">{meta}</div> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface PageContentProps extends React.ComponentProps<"div"> {
  /** Drops the padding and the scroll container, for screens that manage their own (map, calendar, tables). */
  flush?: boolean;
}

/** The scrolling area under the header. */
export function PageContent({ flush = false, className, ...props }: PageContentProps) {
  return (
    <div
      className={cn(
        "relative min-h-0 flex-1",
        flush ? "flex flex-col" : "overflow-y-auto overscroll-contain px-4 pt-2 pb-16 md:px-6",
        className,
      )}
      {...props}
    />
  );
}
