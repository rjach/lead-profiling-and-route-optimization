import { toCsv } from "@/lib/csv";
import { loadVisitRows } from "@/server/data/reports";
import { readReportRange } from "@/server/data/report-logic";
import { teamOrDeny } from "@/server/session";

/**
 * GET /reports/export?range=30
 *
 * Every visit in the range as a CSV file, one row per stop, for Excel or Google Sheets. Admins only.
 * Read fresh rather than cached, so a file never misses a visit recorded a moment ago.
 */
export async function GET(request: Request): Promise<Response> {
  const team = await teamOrDeny(true);
  if ("denied" in team) return team.denied;
  const range = readReportRange(new URL(request.url).searchParams.get("range"));
  const { rows, from, to } = await loadVisitRows(team.user.workspaceId, range);
  const name = from ? `rounds-visits-${from}-to-${to}.csv` : `rounds-visits-to-${to}.csv`;
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
