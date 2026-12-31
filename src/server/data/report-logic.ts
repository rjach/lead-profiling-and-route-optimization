import type { Day, ReportDayPoint, ReportRange, ReportRow, ReportTotals, ReportView, SaleOutcome, VisitStatus } from "../types";

/** Ranges the Reports screen offers, in days back from today. "all" has no start. */
export const REPORT_RANGES: readonly ReportRange[] = ["7", "30", "90", "all"];
export const DEFAULT_REPORT_RANGE: ReportRange = "30";

/** Groups for stops whose lead was deleted after the plan was made, or that sells no known line. */
export const UNKNOWN_AREA = "Unknown place";
export const NO_LINE = "No product line";
const DAY_MS = 86_400_000;

export type ReportStop = {
  leadId: string;
  status: VisitStatus;
  sale: { outcome: SaleOutcome; orderValue: number | null } | null;
};

export type ReportDay = { date: Day; repId: string; km: number; stops: ReportStop[] };

/** What a report needs to know about a lead, already worked out from the team's current office. */
export type ReportLead = { area: string; lines: string[] };

export interface ReportInput {
  range: ReportRange;
  today: Day;
  currency: string;
  /** Route days from the start of the range to today. Later days are ignored. */
  days: ReportDay[];
  repNames: ReadonlyMap<string, string>;
  leads: ReadonlyMap<string, ReportLead>;
  /** The name shown for a rep who was removed from the team. */
  removedRepName: string;
}

/** @returns A value from the URL as a range, falling back to the default */
export function readReportRange(value: unknown): ReportRange {
  return REPORT_RANGES.includes(value as ReportRange) ? (value as ReportRange) : DEFAULT_REPORT_RANGE;
}

/**
 * @param today - "YYYY-MM-DD" at the office
 * @returns The first day a range covers, counting today as one of its days, or null for "all"
 */
export function rangeStart(range: ReportRange, today: Day): Day | null {
  if (range === "all") return null;
  const start = new Date(Date.parse(`${today}T00:00:00.000Z`) - (Number(range) - 1) * DAY_MS);
  return start.toISOString().slice(0, 10);
}

type Tally = Omit<ReportRow, "key" | "label" | "conversion" | "km"> & { km: number };

const emptyTally = (): Tally => ({ planned: 0, done: 0, interested: 0, samples: 0, orders: 0, orderValue: 0, km: 0 });

const DONE: ReadonlySet<VisitStatus> = new Set(["VISITED", "NOT_INTERESTED"]);

function countStop(tally: Tally, stop: ReportStop): void {
  tally.planned += 1;
  if (!DONE.has(stop.status)) return;
  tally.done += 1;
  if (!stop.sale) return;
  if (stop.sale.outcome === "INTERESTED") tally.interested += 1;
  if (stop.sale.outcome === "SAMPLE_LEFT") tally.samples += 1;
  if (stop.sale.outcome === "ORDER_PLACED") {
    tally.orders += 1;
    tally.orderValue += stop.sale.orderValue ?? 0;
  }
}

/** A rep went out on a day when any stop has an outcome. A day nobody recorded drove nowhere we know of. */
const wentOut = (day: ReportDay) => day.stops.some((stop) => stop.status !== "PLANNED");

const conversionOf = ({ orders, done }: Tally) => (done > 0 ? orders / done : null);
const roundKm = (km: number) => Math.round(km * 10) / 10;

function toRows(groups: Map<string, { label: string; tally: Tally }>, withKm: boolean): ReportRow[] {
  return [...groups]
    .map(([key, { label, tally }]) => ({
      key,
      label,
      ...tally,
      conversion: conversionOf(tally),
      km: withKm ? roundKm(tally.km) : null,
    }))
    .sort((a, b) => b.orderValue - a.orderValue || b.orders - a.orders || b.done - a.done || a.label.localeCompare(b.label));
}

function tallyFor(groups: Map<string, { label: string; tally: Tally }>, key: string, label: string): Tally {
  let group = groups.get(key);
  if (!group) {
    group = { label, tally: emptyTally() };
    groups.set(key, group);
  }
  return group.tally;
}

/**
 * Sums visits, results and km over a range: for the team, per rep, per direction from the office
 * and per product line. A lead that sells two lines counts once in each, so the line rows can add
 * up to more than the total.
 *
 * @returns The report, with groups ordered by order value, then orders, then visits done
 */
export function buildReport(input: ReportInput): ReportView {
  const from = rangeStart(input.range, input.today);
  const days = input.days.filter((day) => day.date <= input.today && (from === null || day.date >= from));
  const total = emptyTally();
  let skipped = 0;
  let unrecorded = 0;
  const byRep = new Map<string, { label: string; tally: Tally }>();
  const byArea = new Map<string, { label: string; tally: Tally }>();
  const byLine = new Map<string, { label: string; tally: Tally }>();
  const daily = new Map<Day, ReportDayPoint>();

  for (const day of days) {
    // A working day on a plan stays on the chart even when nobody had stops, so the axis reads as time.
    const point = daily.get(day.date) ?? { date: day.date, planned: 0, done: 0, orders: 0 };
    daily.set(day.date, point);
    if (day.stops.length === 0) continue;
    const repTally = tallyFor(byRep, day.repId, input.repNames.get(day.repId) ?? input.removedRepName);
    if (wentOut(day)) {
      total.km += day.km;
      repTally.km += day.km;
    }
    for (const stop of day.stops) {
      const lead = input.leads.get(stop.leadId);
      const lines = lead && lead.lines.length > 0 ? lead.lines : [NO_LINE];
      for (const tally of [total, repTally, tallyFor(byArea, lead?.area ?? UNKNOWN_AREA, lead?.area ?? UNKNOWN_AREA)]) {
        countStop(tally, stop);
      }
      for (const line of lines) countStop(tallyFor(byLine, line, line), stop);
      if (stop.status === "SKIPPED") skipped += 1;
      if (stop.status === "PLANNED" && day.date < input.today) unrecorded += 1;
      point.planned += 1;
      if (DONE.has(stop.status)) point.done += 1;
      if (stop.sale?.outcome === "ORDER_PLACED" && DONE.has(stop.status)) point.orders += 1;
    }
  }

  const totals: ReportTotals = {
    ...total,
    km: roundKm(total.km),
    conversion: conversionOf(total),
    skipped,
    unrecorded,
    kmPerOrder: total.orders > 0 ? roundKm(total.km / total.orders) : null,
  };
  const points = [...daily.values()].sort((a, b) => a.date.localeCompare(b.date));
  return {
    range: input.range,
    from: from ?? points[0]?.date ?? null,
    to: input.today,
    currency: input.currency,
    totals,
    byRep: toRows(byRep, true),
    byArea: toRows(byArea, false),
    byLine: toRows(byLine, false),
    daily: points,
  };
}
