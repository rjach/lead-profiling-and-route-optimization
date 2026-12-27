import { LEAD_SEARCH_RADIUS_KM, OFFICE_TIME_ZONE } from "@/lib/config";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminPage } from "@/server/session";
import { getTeam } from "@/server/team";
import { OfficeForm } from "./office-form";
import { Fact, SettingsSection } from "./section";

const DESCRIPTION =
  "Every route starts here and comes back here. Rounds searches for leads around your office and measures every distance from it.";

function OfficeFacts() {
  return (
    <dl className="flex flex-col gap-3">
      <Fact label="Lead search">
        Up to <span className="font-mono tabular">{LEAD_SEARCH_RADIUS_KM}</span> km away
      </Fact>
      <Fact label="Time zone">
        <span className="font-mono">{OFFICE_TIME_ZONE}</span>
      </Fact>
    </dl>
  );
}

/** Where every route starts and ends, set by the team's admin. */
export async function OfficeSection() {
  const { workspaceId } = await requireAdminPage();
  const team = await getTeam(workspaceId);
  return (
    <SettingsSection title="Office" description={DESCRIPTION}>
      <OfficeForm office={team?.office ?? null} />
      <OfficeFacts />
      <p className="max-w-prose text-small text-fg-3">
        Moving the office changes lead searches and new plans. Plans you already made keep the office they were built from.
      </p>
    </SettingsSection>
  );
}

/** The same section while the team loads. */
export function OfficeSectionSkeleton() {
  return (
    <SettingsSection title="Office" description={DESCRIPTION}>
      <Skeleton className="h-56 rounded-card sm:h-64" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
      <OfficeFacts />
    </SettingsSection>
  );
}
