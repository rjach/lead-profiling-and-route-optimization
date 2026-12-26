import Link from "next/link";
import { Radar } from "lucide-react";
import { Badge, type LeadBand } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LeadSummary } from "@/server/types";
import { countOf } from "./format";

/** The lead book in one line, with the way to grow it. */
export function LeadBook({ leads }: { leads: LeadSummary }) {
  const bands: { band: LeadBand; count: number }[] = [
    { band: "HIGH", count: leads.high },
    { band: "MEDIUM", count: leads.medium },
    { band: "LOW", count: leads.low },
  ];
  return (
    <section aria-labelledby="leads-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col">
          <h2 id="leads-heading" className="text-title font-semibold text-fg">
            Lead book
          </h2>
          <p className="text-small text-fg-3">{leads.withPhone.toLocaleString("en-US")} with a phone number</p>
        </div>
        <Button
          size="sm"
          nativeButton={false}
          leadingIcon={<Radar aria-hidden />}
          render={<Link href="/leads?find=1" />}
        >
          Find more leads
        </Button>
      </div>
      <Link
        href="/leads"
        className="focus-ring -mx-2 flex w-fit flex-wrap items-center gap-x-4 gap-y-2 rounded-control px-2 py-1.5 transition-colors duration-quick hover:bg-hover active:bg-press"
      >
        <span className="text-body font-medium text-fg tabular">{countOf(leads.total, "lead")}</span>
        {bands.map(({ band, count }) => (
          <span key={band} className="flex items-center gap-1.5">
            <Badge variant="band" band={band} />
            <span className="font-mono text-small text-fg-2 tabular">{count}</span>
          </span>
        ))}
      </Link>
    </section>
  );
}
