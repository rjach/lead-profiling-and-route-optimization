import { Suspense } from "react";

import { AppShell } from "@/components/shell/app-shell";
import { countUnread } from "@/server/data/notifications";
import { getSessionUser } from "@/server/session";

import { SessionGate } from "./session-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Started here and read behind Suspense, so no page waits on the session check.
  const userPromise = getSessionUser();
  // The badge is a nicety: a failed count shows none rather than breaking the shell.
  const unreadPromise = userPromise.then((user) => (user ? countUnread(user.id) : 0)).catch(() => 0);
  return (
    <AppShell userPromise={userPromise} unreadPromise={unreadPromise}>
      <Suspense fallback={null}>
        <SessionGate userPromise={userPromise} />
      </Suspense>
      {children}
    </AppShell>
  );
}
