// BotArena — deterministic integer pseudo-randomness.
// Nothing here reads the clock or Math.random: the same seed always yields the same stream,
// which is what makes order generation and Zufall-fix reproducible byte for byte.

/** Mix up to three 32-bit integers into one well-spread unsigned 32-bit integer (FNV-1a + avalanche). */
export function hash32(a, b = 0, c = 0) {
  let h = (0x811c9dc5 ^ (a >>> 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = (h ^ (b >>> 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  h = (h ^ (c >>> 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Mulberry32: returns a function producing the next unsigned 32-bit integer of the stream. */
export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/** Integer in [0, n) from one 32-bit draw (n must be a positive integer). */
export function randomInt(rng, n) {
  return rng() % n;
}

/** Integer in [lo, hi] inclusive from one 32-bit draw. */
export function randomRange(rng, lo, hi) {
  return lo + (rng() % (hi - lo + 1));
}

/** Turn an unsigned 32-bit draw into a float in [0, 1). */
export function unitFloat(u32) {
  return (u32 >>> 0) / 4294967296;
}