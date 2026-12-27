import { errors, jwtVerify, SignJWT } from "jose";

import { SESSION_AUDIENCE, SESSION_ISSUER, SESSION_MAX_AGE_SECONDS, type SessionClaims } from "./config";
import { ROLES, type Role } from "./roles";

const ALGORITHM = "HS256";

/**
 * Signs a session token (a JWT, HS256) for the person.
 *
 * @param claims - Who signed in, and their session version for revocation
 * @param secret - From `readAuthSecret`
 */
export async function signSessionToken(claims: SessionClaims, secret: Uint8Array): Promise<string> {
  return new SignJWT({ email: claims.email, name: claims.name, sv: claims.sessionVersion, ...(claims.role ? { role: claims.role } : {}) })
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setSubject(claims.userId)
    .setIssuer(SESSION_ISSUER)
    .setAudience(SESSION_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secret);
}

/**
 * Checks a session token's signature, algorithm, issuer, audience and expiry.
 *
 * @returns The claims, or null for a missing, forged, expired or malformed token
 */
export async function verifySessionToken(token: string | undefined, secret: Uint8Array): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      // Pinning the algorithm stops a token from choosing a weaker one (or "none").
      algorithms: [ALGORITHM],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
      maxTokenAge: `${SESSION_MAX_AGE_SECONDS}s`,
      requiredClaims: ["sub", "exp", "iat"],
    });
    const { sub, email, name, sv, role } = payload;
    if (typeof sub !== "string" || typeof email !== "string" || typeof name !== "string" || typeof sv !== "number") return null;
    const claims: SessionClaims = { userId: sub, email, name, sessionVersion: sv };
    if (ROLES.includes(role as Role)) claims.role = role as Role;
    return claims;
  } catch (error) {
    // Expected for stale or tampered cookies; anything else is a bug worth seeing.
    if (!(error instanceof errors.JOSEError)) console.error("Session token check failed:", error);
    return null;
  }
}
