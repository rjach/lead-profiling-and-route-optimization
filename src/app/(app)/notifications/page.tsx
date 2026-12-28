import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { Inbox } from "@/components/notifications/inbox";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { InstallGuide } from "@/components/pwa/install-guide";
import { NOTIFICATION_SETTINGS_HREF } from "@/components/shell/nav";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { loadNotifications } from "@/server/data/notifications";
import { getSessionUser } from "@/server/session";

export const metadata: Metadata = { title: "Notifications" };

async function InboxBody() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  return <Inbox items={await loadNotifications(user.id)} />;
}

function InboxSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5 pt-1">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-full max-w-sm" />
        </div>
      ))}
    </div>
  );
}

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="flex scroll-mt-4 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-heading font-semibold text-fg">
          {title}
        </h2>
        {description ? <p className="max-w-[60ch] text-body text-fg-2">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Everyone's inbox and how to install Rounds on a phone. What to be told about lives in Settings. */
export default function NotificationsPage() {
  return (
    <>
      <PageHeader title="Notifications" />
      <PageContent>
        <div className="grid max-w-6xl gap-x-16 gap-y-12 pt-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <Section id="inbox" title="Inbox">
            <LoadErrorBoundary what="your notifications">
              <Suspense fallback={<InboxSkeleton />}>
                <InboxBody />
              </Suspense>
            </LoadErrorBoundary>
          </Section>
          <div className="flex flex-col gap-12">
            <Section
              id="alerts"
              title="Choose what you hear about"
              description="Turn notifications on or off, pick the kinds you want, and show them on this device."
            >
              <Button
                className="h-11 w-full sm:h-9 sm:w-fit"
                leadingIcon={<Settings strokeWidth={1.5} />}
                nativeButton={false}
                render={<Link href={NOTIFICATION_SETTINGS_HREF} />}
              >
                Notification settings
              </Button>
            </Section>
            <Section
              id="phone"
              title="Use Rounds on your phone"
              description="Rounds installs from the browser in a few taps, with no app store. It then opens full screen from its own icon."
            >
              <div className="rounded-card bg-bg-subtle p-5">
                <InstallGuide />
              </div>
            </Section>
          </div>
        </div>
      </PageContent>
    </>
  );
}
