import type { RngState } from './types';

// mulberry32: tiny, fast, and its whole state is one number, so it serialises with the game state.
export function createRng(seed: number): RngState {
  return { seed: seed >>> 0 };
}

export function nextFloat(r: RngState): number {
  r.seed = (r.seed + 0x6d2b79f5) >>> 0;
  let t = r.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextRange(r: RngState, min: number, max: number): number {
  return min + (max - min) * nextFloat(r);
}

export function nextInt(r: RngState, n: number): number {
  return Math.floor(nextFloat(r) * n);
}

/** Standard normal via Box-Muller. */
export function nextGaussian(r: RngState): number {
  const u = Math.max(nextFloat(r), 1e-12);
  const v = nextFloat(r);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
