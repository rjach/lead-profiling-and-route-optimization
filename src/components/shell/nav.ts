import { CalendarDays, LayoutDashboard, MapPin, Settings, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The five screens, in sidebar order. The command palette builds its "Go to" group from this list. */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: MapPin },
  { href: "/reps", label: "Reps", icon: Users },
  { href: "/plans", label: "Plans", icon: CalendarDays },
  { href: "/settings", label: "Settings", icon: Settings },
];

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
