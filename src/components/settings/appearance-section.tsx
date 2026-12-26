"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { RadioGroup } from "@/components/ui/radio-group";
import { SettingsSection } from "./section";

const THEME_OPTIONS = [
  { value: "system", label: "System", description: "Follows the setting on this device." },
  { value: "light", label: "Light", description: "Easier to read outdoors and in bright rooms." },
  { value: "dark", label: "Dark", description: "Easier on the eyes in the evening." },
] as const;

const subscribeNever = () => () => {};

/** The theme. Applies at once and is remembered on this device. */
export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known in the browser, so the server renders no choice at all.
  const hydrated = React.useSyncExternalStore(subscribeNever, () => true, () => false);
  return (
    <SettingsSection title="Appearance" description="Applies at once, on this device only.">
      <RadioGroup
        aria-label="Theme"
        className="gap-4"
        options={THEME_OPTIONS}
        value={hydrated ? (theme ?? "system") : ""}
        onValueChange={setTheme}
      />
    </SettingsSection>
  );
}
