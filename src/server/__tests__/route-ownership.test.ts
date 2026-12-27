import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({ findFirst: vi.fn(), update: vi.fn(), followUpFind: vi.fn(), followUpUpdate: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {
  routeDay: { findFirst: queries.findFirst, update: queries.update },
  followUp: { findFirst: queries.followUpFind, updateMany: queries.followUpUpdate },
} }));

import { setStopStatus } from "../data/plans";
import { deleteFollowUp, setFollowUp, setFollowUpDone } from "../data/follow-ups";
import { storedStop, TEST_WORKSPACE } from "./helpers";

const repId = "b".repeat(24);
const leadId = "c".repeat(24);
const routeDayId = "d".repeat(24);
const actor = { role: "REP" as const, repId, workspaceId: TEST_WORKSPACE };

beforeEach(() => vi.clearAllMocks());

describe("route and follow-up ownership", () => {
  it("rejects updates to another rep's stop without writing", async () => {
    queries.findFirst.mockResolvedValue({ repId: "e".repeat(24), stops: [storedStop(leadId, 1)] });
    expect(await setStopStatus({ routeDayId, leadId, status: "VISITED" }, actor)).toMatchObject({ reason: "forbidden" });
    expect(queries.update).not.toHaveBeenCalled();
  });

  it("lets a rep record and reopen their own stop", async () => {
    queries.findFirst.mockResolvedValue({ repId, planId: "plan", stops: [storedStop(leadId, 1)] });
    for (const status of ["VISITED", "PLANNED"] as const) {
      expect(await setStopStatus({ routeDayId, leadId, status }, actor)).toMatchObject({ ok: true, data: { status } });
    }
    expect(queries.update).toHaveBeenCalledTimes(2);
    expect(queries.findFirst.mock.calls[0][0].where).toEqual({ id: routeDayId, workspaceId: TEST_WORKSPACE });
  });

  it("treats another team's day as missing", async () => {
    queries.findFirst.mockResolvedValue(null);
    expect(await setStopStatus({ routeDayId, leadId, status: "VISITED" }, actor)).toMatchObject({ reason: "not_found" });
    expect(queries.update).not.toHaveBeenCalled();
  });

  it("rejects another rep's follow-up completion", async () => {
    queries.followUpFind.mockResolvedValue({ repId: "e".repeat(24) });
    expect(await setFollowUpDone(routeDayId, true, actor)).toMatchObject({ reason: "forbidden" });
    expect(queries.followUpUpdate).not.toHaveBeenCalled();
  });

  it("rejects rep scheduling and deletion in the data layer too", async () => {
    expect(await setFollowUp({ leadId, repId, dueDate: "2027-01-08" }, actor, { today: "2026-12-27" })).toMatchObject({ reason: "forbidden" });
    expect(await deleteFollowUp(routeDayId, actor)).toMatchObject({ reason: "forbidden" });
    expect(queries.followUpFind).not.toHaveBeenCalled();
  });
});
