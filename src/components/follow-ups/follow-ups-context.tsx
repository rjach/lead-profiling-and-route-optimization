"use client";

import * as React from "react";
import type { FollowUpView } from "@/server/types";

const FollowUpsContext = React.createContext<FollowUpView[]>([]);

/** Gives the stops below it the open follow-ups, so they need not pass through every layer between. */
export function FollowUpsProvider({ followUps, children }: { followUps: FollowUpView[]; children: React.ReactNode }) {
  return <FollowUpsContext value={followUps}>{children}</FollowUpsContext>;
}

/** @returns Every open follow-up, earliest first */
export function useFollowUps(): FollowUpView[] {
  return React.useContext(FollowUpsContext);
}
