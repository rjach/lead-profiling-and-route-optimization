"use client";

import * as React from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import type { Role } from "@/lib/auth/roles";
import { notificationKindsFor, type NotificationKind, type NotificationPrefs } from "@/lib/notification-kinds";
import { saveNotificationSettings } from "@/server/notification-actions";

const UNREACHABLE = "We could not reach the server. Check your connection and try again.";

interface NotificationPreferencesProps {
  role: Role;
  /** What is saved now. */
  initial: NotificationPrefs;
}

/**
 * One switch for every notification, then one per kind this person can get. Each change saves at
 * once; a failed save puts the switch back and says why.
 */
export function NotificationPreferences({ role, initial }: NotificationPreferencesProps) {
  const [prefs, setPrefs] = React.useState(initial);
  // Saves can overlap when switches are flipped quickly. Only the newest answer may change the screen.
  const latest = React.useRef(0);
  const saved = React.useRef(initial);
  const kinds = notificationKindsFor(role);

  const save = async (next: NotificationPrefs) => {
    const attempt = ++latest.current;
    setPrefs(next);
    let error: string | null = null;
    try {
      const result = await saveNotificationSettings(next);
      if (result.ok) saved.current = result.data;
      else error = result.error;
    } catch {
      error = UNREACHABLE;
    }
    if (attempt !== latest.current) return;
    if (error) {
      setPrefs(saved.current);
      toast.error("Could not save that", { description: error });
    }
  };

  const setKind = (kind: NotificationKind, on: boolean) => {
    const muted = on ? prefs.muted.filter((each) => each !== kind) : [...prefs.muted, kind];
    void save({ ...prefs, muted });
  };

  return (
    <div className="flex flex-col gap-5">
      <Switch
        align="end"
        label={<span className="font-medium">Notifications</span>}
        description={
          prefs.enabled
            ? "On. Turn off to stop every notification, in your inbox and on your devices."
            : "Off. You get nothing until you turn them back on."
        }
        checked={prefs.enabled}
        onCheckedChange={(enabled) => void save({ ...prefs, enabled })}
      />
      <fieldset className="flex flex-col gap-3 rounded-card bg-bg-subtle p-4" disabled={!prefs.enabled}>
        <legend className="float-left mb-1 text-small font-medium text-fg-2">Tell me when</legend>
        {kinds.map((kind) => (
          <Switch
            key={kind.id}
            align="end"
            label={kind.label}
            description={kind.description}
            checked={prefs.enabled && !prefs.muted.includes(kind.id)}
            disabled={!prefs.enabled}
            onCheckedChange={(on) => setKind(kind.id, on)}
          />
        ))}
      </fieldset>
    </div>
  );
}
