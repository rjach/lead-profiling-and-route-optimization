import { OFFICE_TIME_ZONE } from "@/lib/config";
import { findCategory, officeTypeLabel } from "@/lib/leads/catalog";
import type { OfficeProfileView } from "@/server/types";
import { Fact } from "./section";

const NO_LINES = "Not chosen yet. Add what you sell above, so searches match it.";
const NOTHING_TICKED = "Nothing ticked yet. Tick the businesses to find above.";
const NO_RADIUS = "Enter a search radius above.";

/** "a, b and c" */
function list(items: readonly string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? "");
}

/** "Wholesale and franchise, shoes and footwear and school bags", or null while either half is missing */
function describeOffice(profile: OfficeProfileView): string | null {
  const kinds = profile.officeTypes.map(officeTypeLabel);
  const lines = profile.categories.flatMap((id) => findCategory(id)?.label.toLowerCase() ?? []);
  if (kinds.length === 0 || lines.length === 0) return null;
  const kindText = list(kinds);
  return `${kindText.charAt(0).toUpperCase()}${kindText.slice(1).toLowerCase()}, ${list(lines)}`;
}

/** The business types that will be searched, by their screen titles, in the order the lines were added. */
function lookingFor(profile: OfficeProfileView): string {
  if (profile.categories.length === 0) return NO_LINES;
  const titles = profile.categories
    .flatMap((id) => findCategory(id)?.targets ?? [])
    .filter((target) => profile.targets.includes(target.label))
    .map((target) => target.title);
  return titles.length > 0 ? titles.join(", ") : NOTHING_TICKED;
}

interface OfficeFactsProps {
  /** What the form holds right now, saved or not. */
  profile: OfficeProfileView;
  /** Null while the radius field holds something that cannot be saved. */
  radiusKm: number | null;
  /** True when the form differs from what is saved, so the summary says it is a preview. */
  unsaved: boolean;
}

/**
 * A plain-language read-back of the office form. It follows the form as the admin edits, so it always
 * describes what Save will store, and says so while that differs from what is saved.
 */
export function OfficeFacts({ profile, radiusKm, unsaved }: OfficeFactsProps) {
  const office = describeOffice(profile);
  return (
    <div className="flex flex-col gap-3">
      {unsaved ? (
        <p role="status" className="text-small text-warning-text">
          Not saved yet. This is what Save changes will store.
        </p>
      ) : null}
      <dl className="flex flex-col gap-3">
        {office ? <Fact label="Office">{office}</Fact> : null}
        <Fact label="Looking for">{lookingFor(profile)}</Fact>
        <Fact label="Lead search">
          {radiusKm === null ? (
            NO_RADIUS
          ) : (
            <>
              Up to <span className="font-mono tabular">{radiusKm}</span> km away
            </>
          )}
        </Fact>
        <Fact label="Time zone">
          <span className="font-mono">{OFFICE_TIME_ZONE}</span>
        </Fact>
      </dl>
    </div>
  );
}
