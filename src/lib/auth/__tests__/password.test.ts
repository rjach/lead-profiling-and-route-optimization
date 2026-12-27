import { describe, expect, it } from "vitest";

import { hashPassword, needsRehash, verifyAgainstDecoy, verifyPassword } from "../password";

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("kettle on the third shelf");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("kettle on the third shelf", stored)).toBe(true);
    expect(await verifyPassword("kettle on the third shelF", stored)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPassword("same password here")).not.toBe(await hashPassword("same password here"));
  });

  it("treats Unicode forms of one password as the same", async () => {
    const stored = await hashPassword("caf\u00e9 au lait 42");
    expect(await verifyPassword("cafe\u0301 au lait 42", stored)).toBe(true);
  });

  it("returns false for unreadable hashes instead of throwing", async () => {
    for (const stored of ["", "plain", "scrypt$1$2$3$x$y", "bcrypt$2$8$1$AAAA$BBBB", "scrypt$99999999999$8$1$AAAA$BBBB"]) {
      expect(await verifyPassword("anything at all", stored)).toBe(false);
    }
  });

  it("asks for a rehash only when the stored cost is lower", async () => {
    expect(needsRehash(await hashPassword("current cost hash"))).toBe(false);
    expect(needsRehash("scrypt$16384$8$1$AAAA$BBBB")).toBe(true);
  });

  it("the decoy never matches", async () => {
    expect(await verifyAgainstDecoy("anything at all")).toBe(false);
  });
});
