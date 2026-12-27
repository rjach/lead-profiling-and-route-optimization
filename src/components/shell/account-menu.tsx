"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, ChevronsUpDown, LogOut, Smartphone } from "lucide-react";
import type { SessionUser } from "@/lib/auth/config";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { signOutAction } from "@/server/auth-actions";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/components/ui/cn";
import { Menu, MenuContent, MenuGroup, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { REP_COLORS } from "@/components/ui/rep-colors";
import { toast } from "@/components/ui/toaster";
import { Tooltip } from "@/components/ui/tooltip";
import { useShellStore } from "./shell-store";

type SessionReads = { user: Promise<SessionUser | null>; unread: Promise<number> };

const UserContext = React.createContext<SessionReads | null>(null);
const NO_USER: Promise<SessionUser | null> = Promise.resolve(null);
const NO_UNREAD: Promise<number> = Promise.resolve(0);

/** Hands the session reads started in the app layout to the shell without blocking the page. */
export function UserProvider({
  userPromise,
  unreadPromise,
  children,
}: {
  userPromise: Promise<SessionUser | null>;
  unreadPromise: Promise<number>;
  children: React.ReactNode;
}) {
  const value = React.useMemo(() => ({ user: userPromise, unread: unreadPromise }), [userPromise, unreadPromise]);
  return <UserContext value={value}>{children}</UserContext>;
}

/** The signed-in person. Suspends until the session read arrives, so call it inside `<Suspense>`. */
export function useSessionUser(): SessionUser | null {
  return React.use(React.use(UserContext)?.user ?? NO_USER);
}

/** Unread messages in the person's inbox. Suspends like `useSessionUser`. */
export function useUnreadCount(): number {
  return React.use(React.use(UserContext)?.unread ?? NO_UNREAD);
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
  const router = useRouter();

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
        <MenuGroup
          label={
            <span className="flex flex-col font-normal">
              <span className="truncate">{user.email}</span>
              <span className="text-fg-3">{ROLE_LABELS[user.role]}</span>
            </span>
          }
        >
          <MenuItem icon={<Bell aria-hidden />} onClick={() => router.push("/notifications")}>
            Notifications
          </MenuItem>
          <MenuItem icon={<Smartphone aria-hidden />} onClick={() => router.push("/notifications#phone")}>
            Use on your phone
          </MenuItem>
          <MenuSeparator />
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
  const user = useSessionUser();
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
