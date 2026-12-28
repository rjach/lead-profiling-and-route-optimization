import Link from "next/link";
import { redirect } from "next/navigation";
import { PhoneAlerts } from "@/components/pwa/phone-alerts";
import { Skeleton } from "@/components/ui/skeleton";
import { countUnread, loadNotificationPrefs } from "@/server/data/notifications";
import { getSessionUser } from "@/server/session";
import { NotificationPreferences } from "./notification-preferences";
import { SettingsSection } from "./section";

const DESCRIPTION = "Choose what Rounds tells you about. Everything is on until you turn it off.";

/** Which notifications this person gets, and whether this device shows them. Admins and reps both. */
export async function NotificationsSection() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  const [prefs, unread] = await Promise.all([loadNotificationPrefs(user.id), countUnread(user.id)]);
  return (
    <SettingsSection title="Notifications" description={DESCRIPTION}>
      <NotificationPreferences role={user.role} initial={prefs} />
      <div className="flex flex-col gap-3">
        <h3 className="text-title font-semibold text-fg">On this device</h3>
        <PhoneAlerts />
      </div>
      <p className="text-small text-fg-2">
        Messages you already got are in your{" "}
        <Link href="/notifications" className="focus-ring rounded-inner font-medium text-accent-text hover:underline">
          inbox{unread > 0 ? `, ${unread} unread` : ""}
        </Link>
        .
      </p>
    </SettingsSection>
  );
}

/** The same section while it loads. */
export function NotificationsSectionSkeleton() {
  return (
    <SettingsSection title="Notifications" description={DESCRIPTION}>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-72 w-full rounded-card" />
    </SettingsSection>
  );
}
