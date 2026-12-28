import { LEAD_SEARCH_RADIUS_KM } from "@/lib/config";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdminPage } from "@/server/session";
import { getTeam } from "@/server/team";
import { OfficeForm } from "./office-form";
import { SettingsSection } from "./section";

const DESCRIPTION =
  "Every route starts here and comes back here. Rounds searches for leads around your office and measures every distance from it.";

/** Where every route starts and ends, set by the team's admin. */
export async function OfficeSection() {
  const { workspaceId } = await requireAdminPage();
  const team = await getTeam(workspaceId);
  const radiusKm = team?.radiusKm ?? LEAD_SEARCH_RADIUS_KM;
  const profile = team?.profile ?? null;
  return (
    <SettingsSection title="Office" description={DESCRIPTION}>
      <OfficeForm office={team?.office ?? null} radiusKm={radiusKm} profile={profile} />
      <p className="max-w-prose text-small text-fg-3">
        Moving the office affects new lead searches and new plans. Changing what you sell also re-reads the leads you
        already have: one that sells none of your product lines drops to Low and is left out of new plans. Plans you
        already made stay as they are.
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
      <dl className="flex flex-col gap-3">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-5 w-48" />
      </dl>
    </SettingsSection>
  );
}
