import { BarChart3, CalendarDays, LayoutDashboard, MapPin, Route, Settings, Users, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/auth/roles";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who sees the item. The server enforces the same split; this only keeps the menu honest. */
  roles: readonly Role[];
}

export const NOTIFICATIONS_HREF = "/notifications";
/** Where each person chooses which notifications they get. */
export const NOTIFICATION_SETTINGS_HREF = "/settings?section=notifications";

/** Every screen, in sidebar order. The command palette builds its "Go to" group from this list. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, roles: ["ADMIN"] },
  { href: "/", label: "My route", icon: Route, roles: ["REP"] },
  { href: "/leads", label: "Leads", icon: MapPin, roles: ["ADMIN"] },
  { href: "/reps", label: "Reps", icon: Users, roles: ["ADMIN"] },
  { href: "/plans", label: "Plans", icon: CalendarDays, roles: ["ADMIN"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN", "REP"] },
];

/** @returns The screens one role can open, in sidebar order */
export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

/**
 * Whether a nav item is the current section.
 *
 * @param href - The nav item's link
 * @param pathname - Current pathname, or null while it is unknown
 */
export function isNavItemActive(href: string, pathname: string | null): boolean {
  if (pathname === null) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
