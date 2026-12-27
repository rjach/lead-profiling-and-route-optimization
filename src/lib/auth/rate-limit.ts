/**
 * Counts failures per key in a sliding window, to slow down password guessing.
 *
 * Kept in this server's memory: right for one server (this app's setup). With several instances,
 * each keeps its own count, so move it to a shared store such as Redis before scaling out.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  const MAX_KEYS = 10_000;

  function recent(key: string, now: number): number[] {
    const kept = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
    if (kept.length === 0) hits.delete(key);
    else hits.set(key, kept);
    return kept;
  }

  return {
    /** @returns Seconds until the key may try again, or 0 when it is not blocked */
    retryAfter(key: string, now = Date.now()): number {
      const kept = recent(key, now);
      return kept.length < limit ? 0 : Math.ceil((kept[0] + windowMs - now) / 1000);
    },
    /** Records one failure for the key. */
    hit(key: string, now = Date.now()): void {
      // A flood of distinct keys must not grow memory without bound: drop the oldest.
      if (!hits.has(key) && hits.size >= MAX_KEYS) hits.delete(hits.keys().next().value as string);
      hits.set(key, [...recent(key, now), now]);
    },
    /** Forgets the key's failures, after a successful sign-in. */
    reset(key: string): void {
      hits.delete(key);
    },
  };
}
