"use client";

import * as React from "react";
import { ChevronsUpDown, LogOut } from "lucide-react";
import type { SessionUser } from "@/lib/auth/config";
import { signOutAction } from "@/server/auth-actions";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/components/ui/cn";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { REP_COLORS } from "@/components/ui/rep-colors";
import { toast } from "@/components/ui/toaster";
import { Tooltip } from "@/components/ui/tooltip";
import { useShellStore } from "./shell-store";

const UserContext = React.createContext<Promise<SessionUser | null> | null>(null);

/** Hands the session read started in the app layout to the sidebar without blocking the page. */
export function UserProvider({ userPromise, children }: { userPromise: Promise<SessionUser | null>; children: React.ReactNode }) {
  return <UserContext value={userPromise}>{children}</UserContext>;
}

/** A stable palette colour per person, so their avatar looks the same on every device. */
function colorIdFor(email: string): string {
  let hash = 0;
  for (const char of email) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return REP_COLORS[Math.abs(hash) % REP_COLORS.length].id;
}

async function signOut(): Promise<void> {
  try {
    await signOutAction();
    // A full load on purpose: it drops the signed-in app from the client router cache.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${window.location.origin}/`);
  } catch {
    toast.error("Could not sign out", { description: "Check your connection and try again." });
  }
}

interface AccountMenuProps {
  variant: "desktop" | "drawer";
  rowClassName: string;
}

function AccountRow({ user, variant, rowClassName }: AccountMenuProps & { user: SessionUser }) {
  const collapsed = useShellStore((state) => state.sidebarCollapsed);
  const isRail = variant === "desktop" && collapsed;
  const [signingOut, setSigningOut] = React.useState(false);

  return (
    <Menu>
      <Tooltip content={user.name} side="right" sideOffset={10} disabled={!isRail}>
        <MenuTrigger
          render={
            <button type="button" className={cn(rowClassName, "pl-2.5 data-popup-open:bg-hover data-popup-open:text-fg")} />
          }
        >
          <Avatar name={user.name} colorId={colorIdFor(user.email)} size="xs" className="-ml-px" />
          <span className={cn("min-w-0 flex-1 truncate text-left", variant === "desktop" && "shell-label")}>{user.name}</span>
          <ChevronsUpDown
            className={cn("size-3.5 shrink-0 text-fg-3", variant === "desktop" && "shell-label")}
            aria-hidden
          />
        </MenuTrigger>
      </Tooltip>
      <MenuContent side={isRail ? "right" : "top"} align={isRail ? "end" : "start"} className="min-w-56">
        <MenuGroup label={<span className="block truncate font-normal">{user.email}</span>}>
          <MenuItem
            icon={<LogOut aria-hidden />}
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              void signOut().finally(() => setSigningOut(false));
            }}
          >
            {signingOut ? "Signing out" : "Sign out"}
          </MenuItem>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}

function AccountFromContext(props: AccountMenuProps) {
  const promise = React.use(UserContext);
  const user = promise ? React.use(promise) : null;
  return user ? <AccountRow user={user} {...props} /> : null;
}

/** The signed-in person and Sign out, at the foot of the sidebar. Renders nothing while the session loads. */
export function AccountMenu(props: AccountMenuProps) {
  return (
    <React.Suspense fallback={<div className={cn(props.rowClassName, "pointer-events-none")} aria-hidden />}>
      <AccountFromContext {...props} />
    </React.Suspense>
  );
}
