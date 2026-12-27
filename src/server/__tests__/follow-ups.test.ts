import { describe, expect, it } from "vitest";

import { parseFollowUp } from "../data/follow-ups";

const TODAY = "2026-12-28";
const input = { leadId: "a".repeat(24), repId: "b".repeat(24), dueDate: "2027-01-08" };

describe("parseFollowUp", () => {
  it("accepts a later day and stores an empty note as none", () => {
    const result = parseFollowUp({ ...input, note: "  " }, TODAY);
    expect(result.ok && result.data.dueDate.toISOString()).toBe("2027-01-08T00:00:00.000Z");
    expect(result.ok && result.data.note).toBeNull();
  });

  it.each(["2026-12-28", "2026-12-01", "2028-01-03", "2027-02-30", ""])("rejects %j as the day", (dueDate) => {
    const result = parseFollowUp({ ...input, dueDate }, TODAY);
    expect(!result.ok && result.fieldErrors?.dueDate).toBeTruthy();
  });
});
