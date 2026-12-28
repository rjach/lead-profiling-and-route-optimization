import { db } from "@/lib/db";
import type { LivePoll } from "@/lib/live";
import { markActive } from "@/server/data/users";
import { getSessionUser } from "@/server/session";

/** A burst of messages shows as a few toasts, not a wall of them. */
const MAX_NEW = 5;

/**
 * GET /api/live/poll?since=<ISO time>
 *
 * Cheap check a signed-in tab runs every few seconds: which inbox messages arrived after `since`.
 * `now` comes from this server's clock, so the next call does not depend on the browser's clock.
 * 401 when signed out.
 */
export async function GET(request: Request): Promise<Response> {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Sign in to Rounds to continue." }, { status: 401 });

  const now = new Date();
  // A rep's open app is how the admin sees them online. A failed stamp must not cost the poll.
  const stamping = user.role === "REP" ? markActive(user.id, now).catch((error: unknown) => console.warn("Could not stamp activity:", error)) : null;
  const sinceParam = new URL(request.url).searchParams.get("since");
  const since = sinceParam ? new Date(sinceParam) : null;
  const fresh =
    since && !Number.isNaN(since.getTime())
      ? await db.notification.findMany({
          where: { userId: user.id, createdAt: { gt: since } },
          orderBy: { createdAt: "desc" },
          take: MAX_NEW,
          select: { id: true, title: true },
        })
      : [];

  await stamping;
  const body: LivePoll = { now: now.toISOString(), notifications: fresh.reverse() };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
