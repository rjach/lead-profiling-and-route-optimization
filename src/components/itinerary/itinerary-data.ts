import type { Day, OfficeView, PlanLead, PlanRep, PlanView, RouteTotals, StopView, TravelMode } from "@/server/types";

export type ItineraryStop = StopView & { lead: PlanLead };

export type ItineraryDay = {
  date: Day;
  /** Null when the plan holds no route for this rep on this day. */
  routeDayId: string | null;
  stops: ItineraryStop[];
  totals: RouteTotals | null;
};

export type Itinerary = {
  planId: string;
  planName: string;
  office: OfficeView;
  shiftStart: string;
  /** How the plan expects the rep to travel. The rep may switch on their phone. */
  travelMode: TravelMode;
  rep: PlanRep;
  days: ItineraryDay[];
};

/**
 * Cuts a plan down to what one rep needs, so the phone does not download the other reps' routes.
 *
 * @returns The rep's days in order, or null when the rep is not on the plan
 */
export function toItinerary(plan: PlanView, repId: string): Itinerary | null {
  const rep = plan.reps.find((each) => each.id === repId);
  if (!rep) return null;
  const routes = new Map(plan.routeDays.filter((day) => day.repId === repId).map((day) => [day.date, day]));
  return {
    planId: plan.id,
    planName: plan.name,
    office: plan.office,
    shiftStart: plan.rules.shiftStart,
    travelMode: plan.travelMode,
    rep,
    days: plan.days.map((date) => {
      const route = routes.get(date);
      const stops = (route?.stops ?? []).flatMap((stop) => {
        const lead = plan.leads[stop.leadId];
        return lead ? [{ ...stop, lead }] : [];
      });
      stops.sort((a, b) => a.order - b.order);
      return { date, routeDayId: route?.id ?? null, stops, totals: route?.totals ?? null };
    }),
  };
}

/**
 * The day to open on: the one in the link, else today, else the next working day, else the last.
 *
 * @param days - Working days in order, "YYYY-MM-DD"
 */
export function pickStartDay(days: Day[], today: Day, requested?: string): Day {
  if (requested && days.includes(requested)) return requested;
  return days.find((day) => day >= today) ?? days[days.length - 1] ?? today;
}
