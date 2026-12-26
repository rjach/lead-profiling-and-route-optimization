"use client";

import { MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlanLead, VisitStatus } from "@/server/types";
import { toMapsLink, toTelLink } from "./itinerary-format";
import { OUTCOMES } from "./outcomes";

/** Taller on phones, where these are pressed with a thumb while standing up. */
const PHONE_SIZE = "h-11 sm:h-9";

/** Ways to reach the lead: the dialler and the maps app. */
export function ReachButtons({ lead }: { lead: PlanLead }) {
  return (
    <div className="flex flex-wrap gap-2">
      {lead.phone ? (
        <Button
          className={PHONE_SIZE}
          nativeButton={false}
          leadingIcon={<Phone aria-hidden />}
          render={<a href={toTelLink(lead.phone)} aria-label={`Call ${lead.name}, ${lead.phone}`} />}
        >
          {/* Both buttons share a row on the smallest phones only without the number. */}
          <span className="tabular max-[359px]:hidden">{lead.phone}</span>
          <span className="min-[360px]:hidden">Call</span>
        </Button>
      ) : null}
      <Button
        className={PHONE_SIZE}
        nativeButton={false}
        leadingIcon={<MapPin aria-hidden />}
        render={
          <a
            href={toMapsLink(lead)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${lead.name} in Maps, new tab`}
          />
        }
      >
        Open in Maps
      </Button>
    </div>
  );
}

interface OutcomeButtonsProps {
  leadName: string;
  /** The stop the rep is on now gets the filled button. */
  isNext: boolean;
  onPick: (status: VisitStatus) => void;
}

/** One tap records how the visit went. */
export function OutcomeButtons({ leadName, isNext, onPick }: OutcomeButtonsProps) {
  return (
    <div role="group" aria-label={`How did ${leadName} go?`} className="flex gap-1 min-[360px]:gap-1.5">
      {OUTCOMES.map(({ status, label }) => (
        <Button
          key={status}
          variant={status === "VISITED" ? (isNext ? "primary" : "secondary") : "ghost"}
          className={`${PHONE_SIZE} px-2 min-[360px]:px-2.5 ${status === "VISITED" ? "min-w-16 grow sm:min-w-20 sm:grow-0" : ""}`}
          onClick={() => onPick(status)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
