"use client";

import * as React from "react";
import { Check, ExternalLink, Globe, Phone } from "lucide-react";
import { LeadMap } from "@/components/map/lead-map";
import { DetailPanel } from "@/components/shell/detail-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { CopyButton } from "@/components/ui/copy-button";
import { WEEKDAYS } from "@/lib/leads/opening-hours";
import type { LeadScore, LeadView, OfficeView, WeeklyHours } from "@/server/types";
import { CATEGORY_LABELS } from "./lead-filters";
import { formatDayHours, isOpenNow, WEEKDAY_NAMES, type OfficeClock } from "./lead-hours";
import { LeadVisits } from "./lead-visits";
import { toMapLead } from "./map-lead";

const MAX_POINTS = 10;
/** The most each part of the score can give. */
const SCORE_PARTS: { key: keyof LeadScore["parts"]; label: string; max: number }[] = [
  { key: "productFit", label: "Product fit", max: 6 },
  { key: "demand", label: "Demand", max: 3 },
  { key: "contact", label: "Contact", max: 1 },
];

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex min-h-5 items-center justify-between gap-2">
        <h3 className="text-small font-semibold text-fg">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ScoreBreakdown({ parts }: { parts: LeadScore["parts"] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-small">
      {SCORE_PARTS.map(({ key, label, max }) => (
        <div key={key} className="contents">
          <dt className="text-fg-2">{label}</dt>
          <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-fill-2">
            <span
              className="motion-move block h-full origin-left rounded-full bg-accent transition-transform duration-medium ease-smooth-out"
              style={{ transform: `scaleX(${parts[key] / max})` }}
            />
          </span>
          <dd className="text-right text-fg-2 tabular">
            <span className="text-fg">{parts[key]}</span> of {max}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function WhyVisit({ score }: { score: LeadScore }) {
  return (
    <Section title="Why visit">
      <div className="flex items-center gap-3">
        <span className="font-mono text-display font-medium text-fg tabular">
          {score.points}
          <span className="font-sans text-body font-normal text-fg-3"> of {MAX_POINTS}</span>
        </span>
        <Badge variant="band" band={score.band} />
      </div>
      {score.reasons.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {score.reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-2 text-body text-fg-2">
              <Check className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
              {reason}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body text-fg-2">Google lists no products, reviews or phone number for this business.</p>
      )}
      <div className="pt-1">
        <ScoreBreakdown parts={score.parts} />
      </div>
    </Section>
  );
}

function OpeningHours({ hours, clock }: { hours: WeeklyHours; clock: OfficeClock }) {
  return (
    <dl className="-mx-2 flex flex-col text-small">
      {WEEKDAYS.map((day) => {
        const isToday = day === clock.weekday;
        const isClosed = hours[day] === null;
        return (
          <div
            key={day}
            aria-current={isToday ? "date" : undefined}
            className={cn("flex h-7 items-center justify-between rounded-inner px-2", isToday && "bg-fill font-medium")}
          >
            <dt className={isToday ? "text-fg" : "text-fg-2"}>
              {WEEKDAY_NAMES[day]}
              {isToday ? <span className="font-normal text-fg-3"> today</span> : null}
            </dt>
            <dd className={cn(isClosed ? "text-fg-3" : "tabular", !isClosed && (isToday ? "text-fg" : "text-fg-2"))}>
              {formatDayHours(hours[day])}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

const linkButton = (href: string, isExternal: boolean) => (
  <a href={href} {...(isExternal ? { target: "_blank", rel: "noreferrer" } : {})} />
);

function ContactActions({ lead }: { lead: LeadView }) {
  if (!lead.phone && !lead.website && !lead.mapsUrl) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {lead.phone ? (
        <Button
          nativeButton={false}
          render={linkButton(`tel:${lead.phone.replace(/\s+/g, "")}`, false)}
          leadingIcon={<Phone aria-hidden />}
          className="max-md:h-11"
        >
          <span className="sr-only">Call </span>
          <span className="font-mono tabular">{lead.phone}</span>
        </Button>
      ) : null}
      {lead.mapsUrl ? (
        <Button
          nativeButton={false}
          render={linkButton(lead.mapsUrl, true)}
          leadingIcon={<ExternalLink aria-hidden />}
          className="max-md:h-11"
        >
          Open in Maps
        </Button>
      ) : null}
      {lead.website ? (
        <Button
          nativeButton={false}
          render={linkButton(lead.website, true)}
          leadingIcon={<Globe aria-hidden />}
          className="max-md:h-11"
        >
          Website
        </Button>
      ) : null}
    </div>
  );
}

function OpenState({ lead, clock }: { lead: LeadView; clock: OfficeClock }) {
  if (!lead.openingHours) return null;
  return isOpenNow(lead, clock) ? <Badge variant="success">Open now</Badge> : <Badge>Closed now</Badge>;
}

function LeadDetailBody({ lead, office, clock }: { lead: LeadView; office: OfficeView; clock: OfficeClock }) {
  const mapLeads = React.useMemo(() => [toMapLead(lead)], [lead]);
  return (
    <div className="flex flex-col gap-7 pb-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 pt-1 text-body text-fg-2">{lead.address ?? "Address not listed"}</p>
          {lead.address ? <CopyButton value={lead.address} aria-label="Copy address" /> : null}
        </div>
        <ContactActions lead={lead} />
        {lead.phone ? null : <p className="text-small text-fg-3">No phone number listed.</p>}
      </div>
      <WhyVisit score={lead.score} />
      <Section
        title="From the office"
        aside={
          <span className="text-small text-fg-2">
            <span className="font-mono tabular">{lead.distanceKm.toFixed(1)}</span> km away
          </span>
        }
      >
        <LeadMap
          office={office}
          leads={mapLeads}
          selectedLeadId={lead.id}
          pageScroll
          className="h-52 rounded-card"
        />
      </Section>
      <Section title="Opening hours" aside={<OpenState lead={lead} clock={clock} />}>
        {lead.openingHours ? (
          <OpeningHours hours={lead.openingHours} clock={clock} />
        ) : (
          <p className="text-body text-fg-2">Hours not listed. Call before sending a rep.</p>
        )}
      </Section>
      <Section title="Visits">
        <LeadVisits leadId={lead.id} />
      </Section>
    </div>
  );
}

function describeProducts(lead: LeadView): string {
  const labels = lead.categories.map((category) => CATEGORY_LABELS[category]);
  return labels.length > 0 ? `Sells ${labels.join(", ").toLowerCase()}` : "Products not known";
}

export interface LeadDetailPanelProps {
  /** Null while nothing is open. */
  lead: LeadView | null;
  /** The team's office. Leads only exist once it is set. */
  office: OfficeView | null;
  clock: OfficeClock;
  onClose: () => void;
}

/** Everything known about one lead, docked beside the table or map. */
export function LeadDetailPanel({ lead, office, clock, onClose }: LeadDetailPanelProps) {
  // The drawer needs its content while it slides away, so the last lead stays until it is gone.
  const [shown, setShown] = React.useState(lead);
  if (lead && lead !== shown) setShown(lead);
  if (!shown || !office) return null;
  return (
    <DetailPanel
      open={lead !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={shown.name}
      description={describeProducts(shown)}
    >
      <LeadDetailBody key={shown.id} lead={shown} office={office} clock={clock} />
    </DetailPanel>
  );
}
