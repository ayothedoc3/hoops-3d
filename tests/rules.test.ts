import { describe, expect, it } from 'vitest';
import { HALF_L, hoopCenter } from '../src/sim/constants';
import {
  DEFAULT_CLOCK,
  advancePeriod,
  createClock,
  formatClock,
  isOutOfBounds,
  pointsForShot,
  tickClock,
} from '../src/sim/rules';
import { releaseLabel, shotErrorSigma, shotQuality } from '../src/sim/shooting';

describe('scoring zones', () => {
  const h = hoopCenter(1);
  it('2 inside the arc, 3 outside', () => {
    expect(pointsForShot({ x: h.x - 5, y: 0, z: 0 }, 1)).toBe(2);
    expect(pointsForShot({ x: h.x - 7.0, y: 0, z: 0 }, 1)).toBe(2);
    expect(pointsForShot({ x: h.x - 7.5, y: 0, z: 0 }, 1)).toBe(3);
    expect(pointsForShot({ x: h.x - 5.5, y: 0, z: 5.5 }, 1)).toBe(3);
  });
  it('corner threes use the straight line', () => {
    expect(pointsForShot({ x: HALF_L - 1, y: 0, z: 6.9 }, 1)).toBe(3);
    expect(pointsForShot({ x: HALF_L - 1, y: 0, z: -6.9 }, 1)).toBe(3);
    expect(pointsForShot({ x: HALF_L - 1, y: 0, z: 6.5 }, 1)).toBe(2);
  });
  it('mirrors at the other end', () => {
    const o = hoopCenter(-1);
    expect(pointsForShot({ x: o.x + 7.5, y: 0, z: 0 }, -1)).toBe(3);
    expect(pointsForShot({ x: o.x + 4, y: 0, z: 0 }, -1)).toBe(2);
    expect(pointsForShot({ x: -(HALF_L - 1), y: 0, z: 6.9 }, -1)).toBe(3);
  });
  it('out of bounds', () => {
    expect(isOutOfBounds({ x: 0, y: 0, z: 0 })).toBe(false);
    expect(isOutOfBounds({ x: HALF_L + 0.01, y: 0, z: 0 })).toBe(true);
    expect(isOutOfBounds({ x: 0, y: 0, z: -7.7 })).toBe(true);
  });
});

describe('clocks', () => {
  it('shot clock expires before the game clock', () => {
    const c = createClock(DEFAULT_CLOCK);
    let expired = false;
    let steps = 0;
    while (!expired && steps < 10000) {
      expired = tickClock(c, 1 / 60, true).shotClockExpired;
      steps++;
    }
    expect(expired).toBe(true);
    expect(steps).toBeGreaterThanOrEqual(24 * 60 - 1);
    expect(steps).toBeLessThanOrEqual(24 * 60 + 1);
  });
  it('shot clock is frozen when told not to run', () => {
    const c = createClock(DEFAULT_CLOCK);
    for (let i = 0; i < 120; i++) tickClock(c, 1 / 60, false);
    expect(c.shotClock).toBe(24);
    expect(c.gameTime).toBeCloseTo(DEFAULT_CLOCK.quarterSeconds - 2, 6);
  });
  it('quarters advance, ties go to overtime, then final', () => {
    const cfg = { ...DEFAULT_CLOCK, quarterSeconds: 1 };
    const c = createClock(cfg);
    for (let q = 1; q < 4; q++) {
      expect(advancePeriod(c, cfg, false)).toBe('next');
      expect(c.quarter).toBe(q + 1);
    }
    expect(advancePeriod(c, cfg, true)).toBe('next');
    expect(c.quarter).toBe(5);
    expect(c.gameTime).toBe(cfg.overtimeSeconds);
    expect(advancePeriod(c, cfg, false)).toBe('final');
    expect(c.final).toBe(true);
  });
  it('formats the clock', () => {
    expect(formatClock(180)).toBe('3:00');
    expect(formatClock(61.2)).toBe('1:02');
    expect(formatClock(9.46)).toBe('9.5');
  });
});

describe('shot model placeholder', () => {
  it('rewards a release near the marker', () => {
    expect(shotQuality(0.8)).toBe(1);
    expect(shotQuality(0.6)).toBeLessThan(1);
    expect(shotQuality(0.2)).toBe(0);
    expect(releaseLabel(0.81)).toBe('Perfect');
    expect(releaseLabel(0.5)).toBe('Early');
    expect(releaseLabel(1.1)).toBe('Late');
  });
  it('error grows with distance and shrinks with rating and timing', () => {
    expect(shotErrorSigma(8, 80, 1)).toBeGreaterThan(shotErrorSigma(3, 80, 1));
    expect(shotErrorSigma(6, 90, 1)).toBeLessThan(shotErrorSigma(6, 50, 1));
    expect(shotErrorSigma(6, 80, 1)).toBeLessThan(shotErrorSigma(6, 80, 0.2));
  });
});
