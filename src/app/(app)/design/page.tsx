import type { Metadata } from "next";
import { Suspense } from "react";
import { PageContent, PageHeader } from "@/components/shell/page-header";
import { ThemeSwitch } from "@/components/shell/theme-switch";
import { AdminGate } from "../admin-gate";
import { DesignReference } from "./reference";

export const metadata: Metadata = { title: "Design reference" };

/**
 * Every component in src/components/ui in every state. Switch the theme in the top bar to check
 * both. In development `?theme=dark|light`, `?sidebar=rail|open` and
 * `?open=dialog|alert|drawer|date|menu|select|popover|palette|detail` set a state for screenshots.
 */
export default function DesignPage() {
  return (
    <>
      <PageHeader title="Design reference" actions={<ThemeSwitch />} />
      <Suspense fallback={null}>
        <AdminGate />
      </Suspense>
      <PageContent>
        <DesignReference />
      </PageContent>
    </>
  );
}
