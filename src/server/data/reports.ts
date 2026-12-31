import { OFFICE_CURRENCY } from "@/lib/config";
import { db } from "@/lib/db";
import { compassSector, type LatLng } from "@/lib/geo";
import { categoryLabel } from "@/lib/leads/catalog";

import { fromDay, officeToday, toDay } from "../dates";
import type { Day, ReportRange, ReportView, SaleOutcome, VisitStatus } from "../types";
import { REMOVED_REP_NAME } from "./mappers";
import { buildReport, rangeStart, UNKNOWN_AREA, type ReportDay, type ReportLead } from "./report-logic";
import { loadOffice } from "./workspaces";

const VISIT_LABEL: Record<VisitStatus, string> = {
  PLANNED: "Not recorded",
  VISITED: "Visited",
  SKIPPED: "Skipped",
  NOT_INTERESTED: "Not interested",
};

const SALE_LABEL: Record<SaleOutcome, string> = {
  INTERESTED: "Interested",
  SAMPLE_LEFT: "Sample left",
  ORDER_PLACED: "Order placed",
};

type StoredLead = { id: string; name: string; address: string | null; lat: number; lng: number; categories: string[] };

/** The route days, reps and leads of a range, read once for the screen or the export. */
async function loadRange(workspaceId: string, range: ReportRange, today: Day) {
  const from = rangeStart(range, today);
  const fromDate = from ? fromDay(from) : null;
  const [office, routeDays, reps] = await Promise.all([
    loadOffice(workspaceId),
    db.routeDay.findMany({
      where: { workspaceId, date: { ...(fromDate ? { gte: fromDate } : {}), lte: fromDay(today) ?? new Date() } },
      select: { date: true, repId: true, totals: true, stops: true },
      orderBy: { date: "asc" },
    }),
    db.salesRep.findMany({ where: { workspaceId }, select: { id: true, name: true } }),
  ]);
  const leadIds = [...new Set(routeDays.flatMap((day) => day.stops.map((stop) => stop.leadId)))];
  const leads = await db.lead.findMany({
    where: { workspaceId, id: { in: leadIds } },
    select: { id: true, name: true, address: true, lat: true, lng: true, categories: true },
  });
  return {
    office,
    routeDays,
    repNames: new Map(reps.map((rep) => [rep.id, rep.name])),
    leads: new Map<string, StoredLead>(leads.map((lead) => [lead.id, lead])),
  };
}

/** Where a lead is and what it sells, worked out from the team's office as it is now. */
function describeLead(lead: StoredLead, office: LatLng | null): ReportLead {
  return { area: office ? compassSector(office, lead) : UNKNOWN_AREA, lines: lead.categories.map(categoryLabel) };
}

/**
 * Visits, results and km for the team over a range ending today at the office.
 *
 * @returns The report, grouped by rep, direction from the office and product line
 */
export async function loadReport(workspaceId: string, range: ReportRange, now: Date = new Date()): Promise<ReportView> {
  const today = officeToday(now);
  const { office, routeDays, repNames, leads } = await loadRange(workspaceId, range, today);
  const days: ReportDay[] = routeDays.map((day) => ({
    date: toDay(day.date),
    repId: day.repId,
    km: day.totals.km,
    stops: day.stops.map((stop) => ({
      leadId: stop.leadId,
      status: stop.status,
      sale: stop.sale ? { outcome: stop.sale.outcome, orderValue: stop.sale.orderValue ?? null } : null,
    })),
  }));
  const reportLeads = new Map([...leads].map(([id, lead]) => [id, describeLead(lead, office)]));
  return buildReport({
    range,
    today,
    currency: OFFICE_CURRENCY,
    days,
    repNames,
    leads: reportLeads,
    removedRepName: REMOVED_REP_NAME,
  });
}

export const VISIT_CSV_HEADER = [
  "Date",
  "Rep",
  "Lead",
  "Address",
  "Direction from office",
  "Product lines",
  "Visit",
  "Result",
  `Order value (${OFFICE_CURRENCY})`,
  "Spoke to",
  "Note",
  "Km from previous stop",
] as const;

/**
 * Every visit in a range, one row each, for a spreadsheet. Numbers stay plain (12500, not
 * "NPR 12,500") so they can be summed.
 *
 * @returns The header row, then the visits by date and route order, and the file's first and last day
 */
export async function loadVisitRows(
  workspaceId: string,
  range: ReportRange,
  now: Date = new Date(),
): Promise<{ rows: (string | number | null)[][]; from: Day | null; to: Day }> {
  const today = officeToday(now);
  const { office, routeDays, repNames, leads } = await loadRange(workspaceId, range, today);
  const rows = routeDays.flatMap((day) =>
    [...day.stops]
      .sort((a, b) => a.order - b.order)
      .map((stop) => {
        const lead = leads.get(stop.leadId);
        const described = lead ? describeLead(lead, office) : null;
        return [
          toDay(day.date),
          repNames.get(day.repId) ?? REMOVED_REP_NAME,
          lead?.name ?? "Removed lead",
          lead?.address ?? null,
          described?.area ?? UNKNOWN_AREA,
          described?.lines.join("; ") ?? null,
          VISIT_LABEL[stop.status],
          stop.sale ? SALE_LABEL[stop.sale.outcome] : null,
          stop.sale?.orderValue ?? null,
          stop.sale?.contactName ?? null,
          stop.note ?? null,
          stop.legKm,
        ];
      }),
  );
  return { rows: [[...VISIT_CSV_HEADER], ...rows], from: rangeStart(range, today) ?? rows[0]?.[0]?.toString() ?? null, to: today };
}
