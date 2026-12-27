import type { LiveTicket } from "@/lib/live";
import { liveSocketUrl, readLiveConfig, signLiveTicket } from "@/server/live";
import { getSessionUser } from "@/server/session";

/**
 * GET /api/live/ticket
 *
 * A one-minute ticket for opening a socket on the live service, plus its address. Any signed-in
 * account may ask, on a team or not: an invite reaches people before they join one.
 * 401 when signed out, 404 when live updates are not set up on this server.
 */
export async function GET(): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to Rounds to continue." }, { status: 401 });
  const config = readLiveConfig();
  if (!config) return Response.json({ error: "Live updates are not set up on this server." }, { status: 404 });
  const body: LiveTicket = { url: liveSocketUrl(config.url), ticket: await signLiveTicket(user.id, config.secret) };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
