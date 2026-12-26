import type { Metadata } from "next";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { RulesSketch } from "@/components/shell/empty-visuals";
import { ThemeSwitch } from "@/components/shell/theme-switch";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <PageContent>
        <EmptyState
          className="pt-10 md:pt-16"
          visual={<RulesSketch />}
          title="Office and planning rules"
          description="The office address, the search radius and the length of a working day will be set here. Until then Rounds plans with its built-in defaults. The theme can be changed now."
          action={<ThemeSwitch />}
        />
      </PageContent>
    </>
  );
}
