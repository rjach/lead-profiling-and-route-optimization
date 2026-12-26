"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { SegmentedControl } from "@/components/ui/segmented-control";

type ThemeChoice = "system" | "light" | "dark";

/** On phones only the icons show; the words stay for screen readers. */
const optionLabel = (text: string) => <span className="max-sm:sr-only">{text}</span>;

const THEME_OPTIONS = [
  { value: "system", label: optionLabel("System"), icon: <Monitor aria-hidden /> },
  { value: "light", label: optionLabel("Light"), icon: <Sun aria-hidden /> },
  { value: "dark", label: optionLabel("Dark"), icon: <Moon aria-hidden /> },
] as const;

const subscribeNever = () => () => {};

/** True after hydration. The stored theme is only known in the browser. */
function useHydrated(): boolean {
  return React.useSyncExternalStore(subscribeNever, () => true, () => false);
}

/**
 * Flips between light and dark from the theme that is showing now.
 *
 * @returns `toggle` and the resolved theme (undefined until hydrated)
 */
export function useThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const toggle = React.useCallback(
    () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
    [resolvedTheme, setTheme],
  );
  return { toggle, resolvedTheme };
}

/** Sun in dark, moon in light. Both are rendered and CSS picks one, so the server markup is always right. */
export function ThemeIcon({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden>
      <Moon className="size-4 dark:hidden" />
      <Sun className="hidden size-4 dark:block" />
    </span>
  );
}

/**
 * System, Light, Dark. The choice is saved; until one is made the app follows the OS.
 * For the one-click toggle in the sidebar see `useThemeToggle`.
 */
export function ThemeSwitch({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const value: ThemeChoice = hydrated && (theme === "light" || theme === "dark") ? theme : "system";
  return (
    <SegmentedControl
      aria-label="Theme"
      className={className}
      options={THEME_OPTIONS}
      value={value}
      onValueChange={setTheme}
    />
  );
}
