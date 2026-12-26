"use client";

import * as React from "react";
import { toOfficeClock, type OfficeClock } from "./lead-hours";

const TICK_MS = 60_000;

/**
 * The time at the office, moving on every minute.
 *
 * @param initialNow - ISO time from the server, so the first client render matches the server's
 */
export function useOfficeClock(initialNow: string): OfficeClock {
  const [clock, setClock] = React.useState(() => toOfficeClock(new Date(initialNow)));
  React.useEffect(() => {
    const timer = setInterval(() => setClock(toOfficeClock(new Date())), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return clock;
}
