import {
  CORNER_THREE_LENGTH,
  CORNER_THREE_Z,
  HALF_L,
  HALF_W,
  THREE_PT_RADIUS,
  hoopCenter,
  type Side,
} from './constants';
import type { ClockConfig, ClockState, Vec3 } from './types';

export const DEFAULT_CLOCK: ClockConfig = {
  quarters: 4,
  quarterSeconds: 180,
  overtimeSeconds: 60,
  shotClockSeconds: 24,
  offensiveReboundReset: 14,
};

export function isThreePointer(pos: Vec3, side: Side): boolean {
  const fromBaseline = HALF_L - side * pos.x;
  if (Math.abs(pos.z) >= CORNER_THREE_Z && fromBaseline <= CORNER_THREE_LENGTH) return true;
  const c = hoopCenter(side);
  return Math.hypot(pos.x - c.x, pos.z - c.z) >= THREE_PT_RADIUS;
}

export function pointsForShot(pos: Vec3, side: Side): 2 | 3 {
  return isThreePointer(pos, side) ? 3 : 2;
}

export function isOutOfBounds(pos: Vec3): boolean {
  return Math.abs(pos.x) > HALF_L || Math.abs(pos.z) > HALF_W;
}

export function createClock(cfg: ClockConfig): ClockState {
  return { quarter: 1, gameTime: cfg.quarterSeconds, shotClock: cfg.shotClockSeconds, final: false };
}

export interface ClockTick {
  quarterEnded: boolean;
  shotClockExpired: boolean;
}

export function tickClock(clock: ClockState, dt: number, runShotClock: boolean): ClockTick {
  if (clock.final) return { quarterEnded: false, shotClockExpired: false };
  clock.gameTime = Math.max(0, clock.gameTime - dt);
  if (runShotClock) clock.shotClock = Math.max(0, clock.shotClock - dt);
  const quarterEnded = clock.gameTime <= 1e-9;
  return { quarterEnded, shotClockExpired: !quarterEnded && runShotClock && clock.shotClock <= 1e-9 };
}

/** Move to the next period. Returns 'final' if regulation (or an OT) ended without a tie. */
export function advancePeriod(clock: ClockState, cfg: ClockConfig, scoresTied: boolean): 'next' | 'final' {
  if (clock.quarter >= cfg.quarters && !scoresTied) {
    clock.final = true;
    return 'final';
  }
  clock.quarter += 1;
  clock.gameTime = clock.quarter > cfg.quarters ? cfg.overtimeSeconds : cfg.quarterSeconds;
  clock.shotClock = cfg.shotClockSeconds;
  return 'next';
}

export function periodLabel(quarter: number, cfg: ClockConfig): string {
  return quarter > cfg.quarters ? 'OT' + (quarter - cfg.quarters) : 'Q' + quarter;
}

export function formatClock(seconds: number): string {
  if (seconds < 60) return seconds.toFixed(1);
  const s = Math.ceil(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}
