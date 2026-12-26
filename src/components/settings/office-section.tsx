import { LEAD_SEARCH_RADIUS_KM, OFFICE, OFFICE_TIME_ZONE } from "@/lib/config";
import { LeadMap } from "@/components/map/lead-map";
import { CopyButton } from "@/components/ui/copy-button";
import { Fact, SettingsSection } from "./section";

const COORDINATE_DECIMALS = 5;

/** Where every route starts and ends. */
export function OfficeSection() {
  const [name, ...addressParts] = OFFICE.name.split(", ");
  const pin = `${OFFICE.lat.toFixed(COORDINATE_DECIMALS)}, ${OFFICE.lng.toFixed(COORDINATE_DECIMALS)}`;
  return (
    <SettingsSection title="Office" description="Every route starts here and comes back here. Distances to leads are measured from this pin.">
      <LeadMap office={OFFICE} leads={[]} className="h-56 rounded-card sm:h-64" />
      <dl className="flex flex-col gap-3">
        <Fact label="Name">{name}</Fact>
        <Fact label="Address">{addressParts.join(", ")}</Fact>
        <Fact label="Pin">
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono tabular">{pin}</span>
            <CopyButton value={pin} label="Copy pin" copiedLabel="Pin copied" />
          </span>
        </Fact>
        <Fact label="Lead search">
          Up to <span className="font-mono tabular">{LEAD_SEARCH_RADIUS_KM}</span> km away
        </Fact>
        <Fact label="Time zone"><span className="font-mono">{OFFICE_TIME_ZONE}</span></Fact>
      </dl>
      <p className="max-w-prose text-small text-fg-3">
        The office is set in the code for now. To move it, ask a developer to change the pin in{" "}
        <code className="font-mono text-caption text-fg-2">src/lib/config.ts</code>.
      </p>
    </SettingsSection>
  );
}
