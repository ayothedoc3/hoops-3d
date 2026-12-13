// Placeholder shot model. Milestone 1 in ROADMAP.md replaces this with a ratings-driven, calibrated model.

export const SHOT_ARC_DEG = 52;
/** Seconds for the meter to go from 0 to 1 while the shoot button is held. */
export const SHOT_METER_SECONDS = 0.9;
export const PERFECT_RELEASE = 0.8;
export const PERFECT_WINDOW = 0.04;
/** Meter value at which the shot is released automatically. */
export const METER_MAX = 1.2;

/** 1 inside the perfect window, falling to 0 as the release gets further off. */
export function shotQuality(meter: number): number {
  const off = Math.abs(meter - PERFECT_RELEASE);
  if (off <= PERFECT_WINDOW) return 1;
  return Math.max(0, 1 - (off - PERFECT_WINDOW) / 0.32);
}

export function releaseLabel(meter: number): 'Perfect' | 'Good' | 'Early' | 'Late' {
  const off = Math.abs(meter - PERFECT_RELEASE);
  if (off <= PERFECT_WINDOW) return 'Perfect';
  if (off <= 0.12) return 'Good';
  return meter < PERFECT_RELEASE ? 'Early' : 'Late';
}

/** Standard deviation (metres) of where the ball arrives at rim height. */
export function shotErrorSigma(dist: number, rating: number, quality: number): number {
  const r = Math.min(99, Math.max(0, rating)) / 100;
  return (0.05 + 0.022 * dist) * (1.7 - r) * (1.5 - quality);
}

/** Multiplier on shot error from the nearest defender's distance. */
export function contestFactor(defenderDist: number): number {
  return defenderDist >= 1.8 ? 1 : 1 + (1.8 - defenderDist) * 0.6;
}
