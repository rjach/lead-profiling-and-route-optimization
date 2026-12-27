import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  repInvite: { count: vi.fn(), create: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  workspace: { findUnique: vi.fn(), delete: vi.fn() },
  salesRep: { count: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  lead: { count: vi.fn() },
  plan: { count: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("../session", () => ({ getSessionUser: vi.fn() }));

import { REP_COLORS } from "@/components/ui/rep-colors";

import { answerInvite, inviteRep } from "../data/rep-invites";
import { TEST_WORKSPACE } from "./helpers";

const adminId = "a".repeat(24);
const inviteeId = "b".repeat(24);
const inviteId = "c".repeat(24);
const ownTeam = "d".repeat(24);
const newRepId = "e".repeat(24);
const inviter = { id: adminId, name: "Asha", workspaceId: TEST_WORKSPACE };

function account(overrides: Record<string, unknown> = {}) {
  return {
    id: inviteeId,
    email: "aarav@nepaworks.com",
    name: "Aarav Shrestha",
    passwordHash: "x",
    sessionVersion: 0,
    role: "ADMIN",
    repId: null,
    workspaceId: ownTeam,
    ...overrides,
  };
}

/** Makes the invitee's own team look empty, or not. */
function ownTeamWork(count: number) {
  db.salesRep.count.mockResolvedValue(count);
  db.lead.count.mockResolvedValue(0);
  db.plan.count.mockResolvedValue(0);
}

beforeEach(() => {
  vi.resetAllMocks();
  ownTeamWork(0);
});

describe("inviting a rep", () => {
  it("says so when nobody uses Rounds with that email", async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    const result = await inviteRep(inviter, { email: "  Nobody@Example.com " });
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.stringContaining("nobody@example.com") } });
    expect(db.repInvite.create).not.toHaveBeenCalled();
  });

  it("refuses a malformed email before looking anyone up", async () => {
    const result = await inviteRep(inviter, { email: "aarav" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.any(String) } });
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("refuses the admin's own email", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: adminId });
    expect(await inviteRep(inviter, { email: "asha@nepaworks.com" })).toMatchObject({ ok: false });
  });

  it("refuses someone who runs a team with work in it", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: inviteeId }).mockResolvedValueOnce(account());
    ownTeamWork(2);
    const result = await inviteRep(inviter, { email: "aarav@nepaworks.com" });
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.stringContaining("own team") } });
  });

  it("does not send a second invite while one is waiting", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: inviteeId }).mockResolvedValueOnce(account());
    db.repInvite.count.mockResolvedValue(1);
    expect(await inviteRep(inviter, { email: "aarav@nepaworks.com" })).toMatchObject({ ok: false });
    expect(db.repInvite.create).not.toHaveBeenCalled();
  });

  it("invites an existing account with an empty team of its own", async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: inviteeId }).mockResolvedValueOnce(account());
    db.repInvite.count.mockResolvedValue(0);
    db.repInvite.create.mockResolvedValue({ id: inviteId });
    db.workspace.findUnique.mockResolvedValue({ name: "Asha's team" });
    const result = await inviteRep(inviter, { email: "Aarav@NepaWorks.com" });
    expect(result).toEqual({
      ok: true,
      data: { id: inviteId, userId: inviteeId, email: "aarav@nepaworks.com", name: "Aarav Shrestha", teamName: "Asha's team" },
    });
    expect(db.repInvite.create).toHaveBeenCalledWith({
      data: { workspaceId: TEST_WORKSPACE, invitedById: adminId, userId: inviteeId, email: "aarav@nepaworks.com" },
    });
  });
});

describe("answering an invite", () => {
  const pending = { id: inviteId, workspaceId: TEST_WORKSPACE, invitedById: adminId, userId: inviteeId, status: "PENDING" };

  it("turns the account into a rep on the team and closes its own empty team", async () => {
    db.repInvite.findFirst.mockResolvedValue(pending);
    db.user.findUnique
      .mockResolvedValueOnce(account())
      .mockResolvedValueOnce(account({ role: "REP", repId: newRepId, workspaceId: TEST_WORKSPACE }));
    db.repInvite.updateMany.mockResolvedValue({ count: 1 });
    db.salesRep.findMany.mockResolvedValue([{ color: REP_COLORS[0].hex }]);
    db.salesRep.create.mockResolvedValue({ id: newRepId });
    db.workspace.delete.mockResolvedValue({});

    const result = await answerInvite(inviteeId, inviteId, true);

    expect(result).toMatchObject({ ok: true, data: { accepted: true, workspaceId: TEST_WORKSPACE, inviterId: adminId } });
    expect(db.salesRep.create).toHaveBeenCalledWith({
      data: { workspaceId: TEST_WORKSPACE, name: "Aarav Shrestha", color: REP_COLORS[1].hex, active: true },
    });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: inviteeId },
      data: { role: "REP", repId: newRepId, workspaceId: TEST_WORKSPACE },
    });
    expect(db.workspace.delete).toHaveBeenCalledWith({ where: { id: ownTeam } });
  });

  it("declines without touching the account", async () => {
    db.repInvite.findFirst.mockResolvedValue(pending);
    db.user.findUnique.mockResolvedValue(account());
    db.repInvite.updateMany.mockResolvedValue({ count: 1 });

    expect(await answerInvite(inviteeId, inviteId, false)).toMatchObject({ ok: true, data: { accepted: false } });
    expect(db.repInvite.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "DECLINED" }) }),
    );
    expect(db.salesRep.create).not.toHaveBeenCalled();
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("refuses an invite that was withdrawn or answered in another tab", async () => {
    db.repInvite.findFirst.mockResolvedValue(pending);
    db.user.findUnique.mockResolvedValue(account());
    db.repInvite.updateMany.mockResolvedValue({ count: 0 });

    expect(await answerInvite(inviteeId, inviteId, true)).toMatchObject({ ok: false, reason: "not_found" });
    expect(db.salesRep.create).not.toHaveBeenCalled();
  });

  it("will not let someone join while their own team has work in it", async () => {
    db.repInvite.findFirst.mockResolvedValue(pending);
    db.user.findUnique.mockResolvedValue(account());
    ownTeamWork(1);

    expect(await answerInvite(inviteeId, inviteId, true)).toMatchObject({ ok: false, error: expect.stringContaining("You run") });
    expect(db.repInvite.updateMany).not.toHaveBeenCalled();
  });

  it("reopens the invite when joining fails half way", async () => {
    db.repInvite.findFirst.mockResolvedValue(pending);
    db.user.findUnique.mockResolvedValue(account());
    db.repInvite.updateMany.mockResolvedValue({ count: 1 });
    db.salesRep.findMany.mockResolvedValue([]);
    db.salesRep.create.mockRejectedValue(new Error("network"));

    await expect(answerInvite(inviteeId, inviteId, true)).rejects.toThrow("network");
    expect(db.repInvite.update).toHaveBeenCalledWith({ where: { id: inviteId }, data: { status: "PENDING", respondedAt: null } });
  });
});
