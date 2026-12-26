import { Suspense } from "react";
import type { Metadata } from "next";
import { LoadErrorBoundary } from "@/components/overview/load-error";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { OfficeSection } from "@/components/settings/office-section";
import { RulesSection } from "@/components/settings/rules-section";
import { ScoringSection, ScoringSectionSkeleton } from "@/components/settings/scoring-section";
import { SettingsScreen, SettingsScreenFallback } from "@/components/settings/settings-screen";
import { PageContent, PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <PageContent>
        <Suspense fallback={<SettingsScreenFallback />}>
          <SettingsScreen
            sections={{
              office: <OfficeSection />,
              rules: <RulesSection />,
              scoring: (
                <LoadErrorBoundary what="the lead counts">
                  <Suspense fallback={<ScoringSectionSkeleton />}>
                    <ScoringSection />
                  </Suspense>
                </LoadErrorBoundary>
              ),
              appearance: <AppearanceSection />,
            }}
          />
        </Suspense>
      </PageContent>
    </>
  );
}
