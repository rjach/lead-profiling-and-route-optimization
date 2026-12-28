import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn() },
  salesRep: { findMany: vi.fn(), create: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("../session", () => ({ getSessionUser: vi.fn() }));

import { createRepWithLogin } from "../data/rep-access";
import { TEST_WORKSPACE } from "./helpers";

const repId = "e".repeat(24);
const NEW_REP = { name: "Aarav Shrestha", phone: "", email: "  Aarav@GogoJutta.com ", password: "k7mq-x2pd-9wfa" };

beforeEach(() => {
  vi.resetAllMocks();
  db.salesRep.findMany.mockResolvedValue([]);
  db.salesRep.create.mockResolvedValue({ id: repId });
  db.salesRep.delete.mockResolvedValue({ id: repId });
});

describe("adding a rep with a login", () => {
  it("makes the rep and a REP login in the admin's team, with the password hashed", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockResolvedValue({ id: "u" });
    const result = await createRepWithLogin(TEST_WORKSPACE, NEW_REP);
    expect(result).toEqual({ ok: true, data: { repId, name: "Aarav Shrestha", email: "aarav@gogojutta.com" } });
    expect(db.salesRep.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ workspaceId: TEST_WORKSPACE, name: "Aarav Shrestha", phone: null, active: true }),
    });
    const login = db.user.create.mock.calls[0][0].data;
    expect(login).toMatchObject({ email: "aarav@gogojutta.com", role: "REP", repId, workspaceId: TEST_WORKSPACE });
    expect(login.passwordHash).not.toContain(NEW_REP.password);
  });

  it("refuses an email that already has an account, before making anything", async () => {
    db.user.findUnique.mockResolvedValue({ id: "taken" });
    const result = await createRepWithLogin(TEST_WORKSPACE, NEW_REP);
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.any(String) } });
    expect(db.salesRep.create).not.toHaveBeenCalled();
  });

  it("removes the rep again when the login cannot be made", async () => {
    db.user.findUnique.mockResolvedValue(null);
    db.user.create.mockRejectedValue(Object.assign(new Error("Unique constraint"), { code: "P2002" }));
    const result = await createRepWithLogin(TEST_WORKSPACE, NEW_REP);
    expect(result).toMatchObject({ ok: false, fieldErrors: { email: expect.any(String) } });
    expect(db.salesRep.delete).toHaveBeenCalledWith({ where: { id: repId } });
  });

  it("checks every field and reports each one", async () => {
    const result = await createRepWithLogin(TEST_WORKSPACE, { name: "A", phone: "abc", email: "nope", password: "short" });
    expect(result).toMatchObject({
      ok: false,
      fieldErrors: { name: expect.any(String), phone: expect.any(String), email: expect.any(String), password: expect.any(String) },
    });
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });
});
