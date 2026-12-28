import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { NotificationsSection, NotificationsSectionSkeleton } from "@/components/settings/notifications-section";
import { OfficeSection, OfficeSectionSkeleton } from "@/components/settings/office-section";
import { RulesSection } from "@/components/settings/rules-section";
import { ScoringSection, ScoringSectionSkeleton } from "@/components/settings/scoring-section";
import {
  SettingsScreen,
  SettingsScreenFallback,
  type SettingsSectionId,
} from "@/components/settings/settings-screen";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { getSessionUser } from "@/server/session";

export const metadata: Metadata = { title: "Settings" };

const notifications = (
  <LoadErrorBoundary what="your notification settings">
    <Suspense fallback={<NotificationsSectionSkeleton />}>
      <NotificationsSection />
    </Suspense>
  </LoadErrorBoundary>
);

/**
 * The sections one person may open. Only these are rendered: an admin section on a rep's page would
 * send them away, since each admin section checks the role as it loads.
 */
async function SettingsForRole() {
  const user = await getSessionUser();
  if (!user) redirect("/login?expired=1");
  const sections: Partial<Record<SettingsSectionId, React.ReactNode>> =
    user.role === "ADMIN"
      ? {
          office: (
            <LoadErrorBoundary what="the office">
              <Suspense fallback={<OfficeSectionSkeleton />}>
                <OfficeSection />
              </Suspense>
            </LoadErrorBoundary>
          ),
          rules: <RulesSection />,
          scoring: (
            <LoadErrorBoundary what="the lead counts">
              <Suspense fallback={<ScoringSectionSkeleton />}>
                <ScoringSection />
              </Suspense>
            </LoadErrorBoundary>
          ),
          notifications,
          appearance: <AppearanceSection />,
        }
      : { notifications, appearance: <AppearanceSection /> };
  return <SettingsScreen sections={sections} />;
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <PageContent>
        <Suspense fallback={<SettingsScreenFallback />}>
          <SettingsForRole />
        </Suspense>
      </PageContent>
    </>
  );
}
