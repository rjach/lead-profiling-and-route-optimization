import type { MapLead } from "@/components/map/lead-map";
import type { LeadView } from "@/server/types";

/** @returns The fields the shared map draws a lead from */
export function toMapLead(lead: LeadView): MapLead {
  return { id: lead.id, name: lead.name, lat: lead.lat, lng: lead.lng, band: lead.score.band };
}
