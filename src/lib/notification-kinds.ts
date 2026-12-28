/**
 * The kinds of notification Rounds sends, and who can choose to hear them. Pure: no Prisma, Next or
 * React, so server code, the settings screen and tests share it.
 *
 * A kind's `id` is stored in a person's muted list, so an id is never renamed once it has shipped.
 */

import type { Role } from "./auth/roles";

export const NOTIFICATION_KINDS = [
  {
    id: "REP_HEADED_OUT",
    role: "ADMIN",
    label: "A rep heads out",
    description: "When a rep leaves to start the day's stops.",
  },
  {
    id: "REP_ENDED_DAY",
    role: "ADMIN",
    label: "A rep ends their day",
    description: "When a rep stops sharing where they are for the day.",
  },
  {
    id: "REP_FINISHED_STOPS",
    role: "ADMIN",
    label: "A rep records every stop",
    description: "With how many were visited, skipped or not interested.",
  },
  {
    id: "REP_FIRST_SIGN_IN",
    role: "ADMIN",
    label: "A rep signs in for the first time",
    description: "So you know the login you gave them works.",
  },
  {
    id: "TEAM_CHANGES",
    role: "ADMIN",
    label: "Someone joins or turns down the team",
    description: "When a person answers a team invite.",
  },
  {
    id: "NEW_ROUTE",
    role: "REP",
    label: "New route",
    description: "When you are put on a plan, with your first day and number of visits.",
  },
  {
    id: "ROUTE_CHANGED",
    role: "REP",
    label: "Route changed or removed",
    description: "When the days ahead are planned again, or a plan you are on is deleted.",
  },
  {
    id: "FOLLOW_UP",
    role: "REP",
    label: "Follow-up booked",
    description: "When an admin books you a return visit.",
  },
] as const satisfies readonly { id: string; role: Role; label: string; description: string }[];

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]["id"];

/** What a person chose. Everything is on until they turn it off. */
export type NotificationPrefs = {
  /** False stops every notification, in the inbox and on devices. */
  enabled: boolean;
  /** Kinds this person turned off. Stored this way round so new kinds start on. */
  muted: NotificationKind[];
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { enabled: true, muted: [] };

const KIND_IDS: ReadonlySet<string> = new Set(NOTIFICATION_KINDS.map((kind) => kind.id));

export function isNotificationKind(value: unknown): value is NotificationKind {
  return typeof value === "string" && KIND_IDS.has(value);
}

/** @returns The kinds one role can hear, in the order the settings screen lists them */
export function notificationKindsFor(role: Role) {
  return NOTIFICATION_KINDS.filter((kind) => kind.role === role);
}

/**
 * @param kind - The kind of message, or undefined for one that always goes out, like a test or an invite
 * @returns True when this person should get the message
 */
export function wantsNotification(prefs: NotificationPrefs, kind: NotificationKind | undefined): boolean {
  if (kind === undefined) return true;
  return prefs.enabled && !prefs.muted.includes(kind);
}

/** Reads stored values defensively: unset reads as on, and unknown kinds are dropped. */
export function readNotificationPrefs(stored: { notificationsOff?: boolean | null; mutedNotifications?: readonly string[] | null }): NotificationPrefs {
  return {
    enabled: stored.notificationsOff !== true,
    muted: [...new Set(stored.mutedNotifications ?? [])].filter(isNotificationKind),
  };
}
