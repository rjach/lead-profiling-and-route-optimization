"use client";

import * as React from "react";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import type { SessionUser } from "@/lib/auth/config";
import { UserProvider } from "./account-menu";
import { CommandPalette } from "./command-palette";
import { ServiceWorkerBridge } from "./service-worker-bridge";
import { DetailSlot } from "./detail-panel";
import { LiveUpdates } from "./live-updates";
import { SidebarBody } from "./sidebar";
import { useShellStore } from "./shell-store";

const MAIN_ID = "main";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Cmd/Ctrl+B folds the sidebar, without animation because it is a keyboard action. */
function useSidebarShortcut() {
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      useShellStore.getState().toggleSidebar({ instant: true });
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}

function MobileNav() {
  const open = useShellStore((state) => state.mobileNavOpen);
  const setOpen = useShellStore((state) => state.setMobileNavOpen);
  return (
    <Drawer side="left" open={open} onOpenChange={setOpen}>
      <DrawerContent title="Navigation" hideHeader flush width={288} className="bg-bg-subtle">
        <SidebarBody variant="drawer" onNavigate={() => setOpen(false)} />
      </DrawerContent>
    </Drawer>
  );
}

/**
 * The app frame: a sidebar that folds to an icon rail (a drawer on phones), the page column, and a
 * right-hand column that a screen fills with `DetailPanel`. Each page renders `PageHeader` then
 * `PageContent` as its children.
 */
export function AppShell({
  children,
  userPromise,
  unreadPromise,
}: {
  children: React.ReactNode;
  /** The session read, started by the layout and not awaited, so the shell paints first. */
  userPromise: Promise<SessionUser | null>;
  /** Unread messages in the person's inbox, read the same way. */
  unreadPromise: Promise<number>;
}) {
  const syncSidebarFromDocument = useShellStore((state) => state.syncSidebarFromDocument);
  // The pre-paint script already set the layout; this brings React state in line with it.
  React.useLayoutEffect(() => syncSidebarFromDocument(), [syncSidebarFromDocument]);
  useSidebarShortcut();

  return (
    <UserProvider userPromise={userPromise} unreadPromise={unreadPromise}>
    <div className="relative flex h-dvh min-h-0 w-full overflow-clip bg-bg">
      <a
        href={`#${MAIN_ID}`}
        className="focus-ring sr-only z-80 rounded-control bg-pop px-3 py-2 text-body font-medium text-fg shadow-pop focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <aside
        id="shell-sidebar"
        aria-label="Sidebar"
        className="shell-sidebar hidden shrink-0 overflow-hidden bg-bg-subtle md:block"
      >
        <SidebarBody variant="desktop" />
      </aside>
      <main id={MAIN_ID} tabIndex={-1} className="flex min-w-0 flex-1 flex-col outline-none">
        {children}
      </main>
      <DetailSlot />
      <MobileNav />
      {/* The palette's commands depend on the role, read from the session. */}
      <React.Suspense fallback={null}>
        <CommandPalette />
      </React.Suspense>
      <ServiceWorkerBridge />
      {/* usePathname() reads the URL at request time, so it must not block the page's prerender. */}
      <React.Suspense fallback={null}>
        <LiveUpdates />
      </React.Suspense>
    </div>
    </UserProvider>
  );
}
