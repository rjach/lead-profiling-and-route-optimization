/**
 * Mulberry32 pseudo-random generator. Seeded, so a plan can be rebuilt exactly.
 *
 * @returns A function giving the next number in [0, 1)
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** @returns A whole number in [0, count) */
export function randomIndex(rng: () => number, count: number): number {
  return Math.floor(rng() * count);
}
