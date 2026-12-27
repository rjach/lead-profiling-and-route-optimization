import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  setFollowUp: vi.fn(),
  deleteFollowUp: vi.fn(),
  setFollowUpDone: vi.fn(),
  updateTag: vi.fn(),
  after: vi.fn(),
}));

vi.mock("../session", () => ({ getSessionUser: mocks.getSessionUser }));
vi.mock("next/cache", () => ({ updateTag: mocks.updateTag }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("../data/follow-ups", () => mocks);
vi.mock("../notifications/events", () => ({ followUpBooked: vi.fn() }));

import { deleteFollowUp, setFollowUp, setFollowUpDone } from "../follow-up-actions";
import { attempt } from "../result";

const rep = { id: "a".repeat(24), role: "REP", repId: "b".repeat(24), workspaceId: "9".repeat(24) };
const input = { leadId: "c".repeat(24), repId: rep.repId, dueDate: "2027-01-08" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSessionUser.mockResolvedValue(rep);
});

describe("server action permissions", () => {
  it("blocks reps from creating or moving follow-ups before any database mutation", async () => {
    expect(await setFollowUp(input)).toMatchObject({ ok: false, reason: "forbidden" });
    expect(mocks.setFollowUp).not.toHaveBeenCalled();
  });

  it("blocks reps from deleting follow-ups", async () => {
    expect(await deleteFollowUp("d".repeat(24))).toMatchObject({ ok: false, reason: "forbidden" });
    expect(mocks.deleteFollowUp).not.toHaveBeenCalled();
  });

  it("still lets reps record follow-up completion through the ownership check", async () => {
    mocks.setFollowUpDone.mockResolvedValue({ ok: true, data: { id: "follow-up" } });
    expect(await setFollowUpDone("follow-up", true)).toMatchObject({ ok: true });
    expect(mocks.setFollowUpDone).toHaveBeenCalledWith("follow-up", true, rep);
  });

  it("allows admins to schedule and notifies after success", async () => {
    mocks.getSessionUser.mockResolvedValue({ ...rep, role: "ADMIN", repId: null });
    mocks.setFollowUp.mockResolvedValue({ ok: true, data: { id: "follow-up" } });
    expect(await setFollowUp(input)).toMatchObject({ ok: true });
    expect(mocks.setFollowUp).toHaveBeenCalledOnce();
    expect(mocks.after).toHaveBeenCalledOnce();
  });

  it("blocks signed-out callers and defaults new mutations to admin only", async () => {
    const work = vi.fn();
    expect(await attempt("change a plan", work)).toMatchObject({ reason: "forbidden" });
    mocks.getSessionUser.mockResolvedValue(null);
    expect(await attempt("record a visit", work, "signed-in")).toMatchObject({ ok: false });
    expect(work).not.toHaveBeenCalled();
  });

  it("refuses a login that belongs to no team, so it can read or change nothing", async () => {
    const work = vi.fn();
    mocks.getSessionUser.mockResolvedValue({ ...rep, repId: null, workspaceId: null });
    expect(await attempt("record a visit", work, "signed-in")).toMatchObject({ ok: false, reason: "forbidden" });
    expect(work).not.toHaveBeenCalled();
  });

  it("refreshes only the caller's team cache", async () => {
    mocks.setFollowUpDone.mockResolvedValue({ ok: true, data: { id: "follow-up" } });
    await setFollowUpDone("follow-up", true);
    expect(mocks.updateTag).toHaveBeenCalledWith(`follow-ups:${rep.workspaceId}`);
  });
});
