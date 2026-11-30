// Small deterministic helpers. Everything random in the sandbox goes through these,
// so the same inputs + seed always give the same layout.

function mix(h: number, v: number): number {
  h = Math.imul(h ^ (v | 0), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h >>> 0;
}

/** Hash any integers into a float in [0, 1). */
export function hash01(seed: number, ...vals: number[]): number {
  let h = (seed >>> 0) ^ 0x2545f491;
  for (const v of vals) h = mix(h, v);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Stable integer id for a string (person ids etc). */
export function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Smooth 1D value noise in roughly [-1, 1]. Two octaves. */
export function noise1(seed: number, channel: number, t: number): number {
  return 0.7 * octave(seed, channel, t) + 0.3 * octave(seed + 101, channel, t * 2.3);
}

function octave(seed: number, channel: number, t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const a = hash01(seed, channel, i);
  const b = hash01(seed, channel, i + 1);
  const u = f * f * (3 - 2 * f);
  return (a + (b - a) * u) * 2 - 1;
}

/** Seeded PRNG for one-off sequences (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
