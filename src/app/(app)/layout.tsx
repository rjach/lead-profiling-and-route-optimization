import { Suspense } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { getSessionUser } from "@/server/session";

import { SessionGate } from "./session-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Started here and read behind Suspense, so no page waits on the session check.
  const userPromise = getSessionUser();
  return (
    <AppShell userPromise={userPromise}>
      <Suspense fallback={null}>
        <SessionGate userPromise={userPromise} />
      </Suspense>
      {children}
    </AppShell>
  );
}
