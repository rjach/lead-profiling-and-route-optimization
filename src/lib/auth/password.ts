import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

/*
 * Passwords are hashed with scrypt, a memory-hard function built into Node, so guessing
 * a leaked hash costs real memory per try. Stored as
 *   scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>
 * so the cost can be raised later without breaking existing accounts.
 */

const PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_BYTES = 64;
/** About 100 ms per hash on a laptop: fine for a person, slow for an attacker. */
const COST = { N: 2 ** 15, r: 8, p: 1 } as const;
// scrypt needs 128 * N * r bytes; give it headroom over Node's 32 MB default.
const MAX_MEMORY = 128 * COST.N * COST.r * 2;

function derive(password: string, salt: Buffer, options: ScryptOptions & { N: number; r: number; p: number }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, { ...options, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** @returns A salted scrypt hash of the password, safe to store */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, COST);
  return [PREFIX, COST.N, COST.r, COST.p, salt.toString("base64"), key.toString("base64")].join("$");
}

/**
 * Compares a password with a stored hash in constant time.
 *
 * @returns False for a wrong password or an unreadable hash; never throws for bad input
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [prefix, n, r, p, saltText, keyText] = stored.split("$");
  const N = Number(n);
  const cost = { N, r: Number(r), p: Number(p) };
  if (prefix !== PREFIX || !saltText || !keyText || ![N, cost.r, cost.p].every(Number.isInteger) || N > 2 ** 20) return false;
  const expected = Buffer.from(keyText, "base64");
  try {
    const actual = await derive(password, Buffer.from(saltText, "base64"), cost);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** @returns True when a stored hash uses a lower cost than today's, so it is rehashed at sign-in */
export function needsRehash(stored: string): boolean {
  const [prefix, n, r, p] = stored.split("$");
  return prefix !== PREFIX || Number(n) < COST.N || Number(r) !== COST.r || Number(p) !== COST.p;
}

let decoy: Promise<string> | null = null;

/**
 * Runs a full hash comparison against a throwaway hash. Called when the email is unknown, so a
 * wrong email takes as long as a wrong password and response times do not reveal who has an account.
 */
export async function verifyAgainstDecoy(password: string): Promise<false> {
  decoy ??= hashPassword(randomBytes(SALT_BYTES).toString("base64"));
  await verifyPassword(password, await decoy);
  return false;
}
