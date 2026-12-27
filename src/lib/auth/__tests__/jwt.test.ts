import { SignJWT, UnsecuredJWT } from "jose";
import { describe, expect, it } from "vitest";

import { SESSION_AUDIENCE, SESSION_ISSUER } from "../config";
import { signSessionToken, verifySessionToken } from "../jwt";

const secret = new TextEncoder().encode("a-test-secret-that-is-long-enough-for-hs256");
const otherSecret = new TextEncoder().encode("another-secret-that-is-long-enough-for-hs256");
const claims = { userId: "65f1c0ffee0000000000abcd", email: "asha@nepaworks.com", name: "Asha Gurung", sessionVersion: 2 };

function token(overrides: { iss?: string; aud?: string; exp?: number; iat?: number } = {}, key = secret) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: claims.email, name: claims.name, sv: claims.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuer(overrides.iss ?? SESSION_ISSUER)
    .setAudience(overrides.aud ?? SESSION_AUDIENCE)
    .setIssuedAt(overrides.iat ?? now)
    .setExpirationTime(overrides.exp ?? now + 3600)
    .sign(key);
}

describe("session tokens", () => {
  it("round-trips the claims", async () => {
    expect(await verifySessionToken(await signSessionToken(claims, secret), secret)).toEqual(claims);
  });

  it("rejects a missing token", async () => {
    expect(await verifySessionToken(undefined, secret)).toBeNull();
    expect(await verifySessionToken("", secret)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    expect(await verifySessionToken(await token({}, otherSecret), secret)).toBeNull();
  });

  it("rejects a tampered payload", async () => {
    const [header, , signature] = (await signSessionToken(claims, secret)).split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "attacker", email: "x@y.z", name: "X", sv: 0 })).toString("base64url");
    expect(await verifySessionToken(`${header}.${forged}.${signature}`, secret)).toBeNull();
  });

  it("rejects an unsigned token", async () => {
    const unsigned = new UnsecuredJWT({ email: claims.email, name: claims.name, sv: 0 })
      .setSubject(claims.userId)
      .setIssuer(SESSION_ISSUER)
      .setAudience(SESSION_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .encode();
    expect(await verifySessionToken(unsigned, secret)).toBeNull();
  });

  it("rejects another algorithm, even with the right key", async () => {
    const hs512 = await new SignJWT({ email: claims.email, name: claims.name, sv: 0 })
      .setProtectedHeader({ alg: "HS512" })
      .setSubject(claims.userId)
      .setIssuer(SESSION_ISSUER)
      .setAudience(SESSION_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a".repeat(64)));
    expect(await verifySessionToken(hs512, new TextEncoder().encode("a".repeat(64)))).toBeNull();
  });

  it("rejects an expired token", async () => {
    const now = Math.floor(Date.now() / 1000);
    expect(await verifySessionToken(await token({ iat: now - 7200, exp: now - 3600 }), secret)).toBeNull();
  });

  it("rejects a token older than the session length, whatever its exp says", async () => {
    const now = Math.floor(Date.now() / 1000);
    expect(await verifySessionToken(await token({ iat: now - 8 * 86400, exp: now + 3600 }), secret)).toBeNull();
  });

  it("rejects the wrong issuer or audience", async () => {
    expect(await verifySessionToken(await token({ iss: "someone-else" }), secret)).toBeNull();
    expect(await verifySessionToken(await token({ aud: "other-app" }), secret)).toBeNull();
  });

  it("rejects garbage", async () => {
    expect(await verifySessionToken("not.a.jwt", secret)).toBeNull();
  });
});
