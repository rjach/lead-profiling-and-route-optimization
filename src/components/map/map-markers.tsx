import * as React from "react";
import type { LeafletKeyboardEvent, Marker as LeafletMarker } from "leaflet";
import { Marker, Tooltip } from "react-leaflet";
import type { LeadBand } from "@/components/ui/badge";
import { leadColor } from "./map-colors";
import { createLeadIcon, createOfficeIcon, createYouIcon } from "./marker-icons";
import type { LeadMapProps, MapLead } from "./types";

/** Stacking on the map: strong leads over weak ones, then the office, numbered stops and the selection. */
const BAND_Z: Record<LeadBand, number> = { LOW: 0, MEDIUM: 1000, HIGH: 2000 };
const OFFICE_Z = 3000;
const NUMBERED_Z = 4000;
const SELECTED_Z = 8000;
const RISE_Z = 9000;
const BAND_NAME: Record<LeadBand, string> = { HIGH: "high", MEDIUM: "medium", LOW: "low" };

function describeLead({ name, band, label }: MapLead): string {
  return `${label ? `${label}. ` : ""}${name}, ${BAND_NAME[band]} priority`;
}

interface LeadMarkerProps {
  lead: MapLead;
  /** Pixels to the right, when another lead has the same address. */
  shiftX?: number;
  selected: boolean;
  onSelect?: (id: string) => void;
}

/** A lead as a round marker that works with mouse, touch and keyboard. */
export const LeadMarker = React.memo(function LeadMarker({ lead, shiftX, selected, onSelect }: LeadMarkerProps) {
  const ref = React.useRef<LeafletMarker>(null);
  const { id, band, label } = lead;
  const color = leadColor(lead);
  const icon = React.useMemo(() => createLeadIcon(band, color, label, shiftX), [band, color, label, shiftX]);
  const description = describeLead(lead);

  // Selection is an attribute, not a new icon: rebuilding the element would drop keyboard focus.
  React.useEffect(() => {
    const element = ref.current?.getElement();
    if (!element) return;
    element.toggleAttribute("data-selected", selected);
    element.setAttribute("aria-pressed", String(selected));
    element.setAttribute("aria-label", description);
  }, [selected, description, icon]);

  const eventHandlers = React.useMemo(
    () => ({
      click: () => onSelect?.(id),
      keydown: ({ originalEvent }: LeafletKeyboardEvent) => {
        if (originalEvent.key !== "Enter" && originalEvent.key !== " ") return;
        originalEvent.preventDefault();
        onSelect?.(id);
      },
    }),
    [id, onSelect],
  );

  return (
    <Marker
      ref={ref}
      position={lead}
      icon={icon}
      zIndexOffset={selected ? SELECTED_Z : BAND_Z[band] + (label ? NUMBERED_Z : 0)}
      riseOnHover
      riseOffset={RISE_Z}
      eventHandlers={eventHandlers}
    >
      <Tooltip direction="top" offset={TOOLTIP_OFFSET} opacity={1}>
        {lead.name}
      </Tooltip>
    </Marker>
  );
});

const TOOLTIP_OFFSET: [number, number] = [0, -6];

/** Where every route starts and ends. */
export function OfficeMarker({ office }: { office: LeadMapProps["office"] }) {
  const ref = React.useRef<LeafletMarker>(null);
  const [icon] = React.useState(createOfficeIcon);
  React.useEffect(() => {
    const element = ref.current?.getElement();
    // The office is not a control, it only shows its name.
    element?.setAttribute("role", "img");
    element?.setAttribute("aria-label", `Office: ${office.name}`);
  }, [office.name]);
  return (
    <Marker ref={ref} position={office} icon={icon} zIndexOffset={OFFICE_Z}>
      <Tooltip direction="top" offset={TOOLTIP_OFFSET} opacity={1}>
        {office.name}
      </Tooltip>
    </Marker>
  );
}

/** Above every lead, so the rep always finds themself. */
const YOU_Z = 7000;

/** Where the rep is now. Not a control: it only says so. */
export function YouMarker({ you }: { you: NonNullable<LeadMapProps["you"]> }) {
  const ref = React.useRef<LeafletMarker>(null);
  const [icon] = React.useState(createYouIcon);
  React.useEffect(() => {
    const element = ref.current?.getElement();
    element?.setAttribute("role", "img");
    element?.setAttribute("aria-label", you.label);
  }, [you.label]);
  return (
    <Marker ref={ref} position={you} icon={icon} zIndexOffset={YOU_Z} keyboard={false}>
      <Tooltip direction="top" offset={TOOLTIP_OFFSET} opacity={1}>
        {you.label}
      </Tooltip>
    </Marker>
  );
}
