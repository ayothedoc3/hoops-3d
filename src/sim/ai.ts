// Placeholder rule-based behaviour. Deliberately simple: see ROADMAP.md milestones 3-5 for the real thing.
import { attackSide, hoopCenter } from './constants';
import { nextGaussian, nextInt } from './rng';
import type { GameState, PlayerState, TeamId, Vec3 } from './types';

export type Action = { type: 'shoot'; meter: number } | { type: 'pass'; target: number };

export interface Intent {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  action: Action | null;
}

export function idle(): Intent {
  return { moveX: 0, moveZ: 0, sprint: false, action: null };
}

/** Offensive spacing spots: [distance out from the hoop along the court, z]. */
const SPOTS: ReadonlyArray<readonly [number, number]> = [
  [8.2, 0], // PG top
  [5.8, 5.4], // SG wing
  [1.2, -6.6], // SF corner
  [4.6, -2.6], // PF elbow
  [1.6, 2.4], // C block
];

export function offenseSpot(team: TeamId, slot: number): { x: number; z: number } {
  const side = attackSide(team);
  const hoop = hoopCenter(side);
  const [lx, z] = SPOTS[slot % SPOTS.length];
  return { x: hoop.x - side * lx, z };
}

export function moveToward(p: PlayerState, tx: number, tz: number, sprint: boolean, arrive = 1.2): Intent {
  const dx = tx - p.pos.x;
  const dz = tz - p.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.2) return idle();
  const k = Math.min(1, d / arrive) / d;
  return { moveX: dx * k, moveZ: dz * k, sprint, action: null };
}

export function nearestPlayer(s: GameState, team: TeamId, pos: Vec3): number {
  let best = -1;
  let bestD = Infinity;
  for (const p of s.players) {
    if (p.team !== team) continue;
    const d = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z);
    if (d < bestD) {
      bestD = d;
      best = p.idx;
    }
  }
  return best;
}

export function aiIntent(s: GameState, p: PlayerState): Intent {
  const b = s.ball;
  if (b.mode === 'dead' || s.clock.final) return idle();
  if (b.mode === 'held' && b.holder === p.idx) return ballHandlerIntent(s, p);
  if (b.mode === 'loose' && nearestPlayer(s, p.team, b.pos) === p.idx) return moveToward(p, b.pos.x, b.pos.z, true, 0.2);
  if (b.mode === 'pass' && b.passTarget === p.idx) return moveToward(p, b.pos.x, b.pos.z, false, 0.3);
  if (p.team === s.possession) {
    const spot = offenseSpot(p.team, p.slot);
    return moveToward(p, spot.x, spot.z, false);
  }
  return defendIntent(s, p);
}

/** Man-to-man: stand between your man and the hoop you defend. */
function defendIntent(s: GameState, p: PlayerState): Intent {
  const man = s.players.find((q) => q.team !== p.team && q.slot === p.slot);
  if (!man) return idle();
  const hoop = hoopCenter(attackSide(man.team));
  const dx = hoop.x - man.pos.x;
  const dz = hoop.z - man.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const gap = s.ball.holder === man.idx ? 1.1 : 1.6;
  const k = Math.min(gap, d * 0.5) / d;
  const tx = man.pos.x + dx * k;
  const tz = man.pos.z + dz * k;
  const far = Math.hypot(tx - p.pos.x, tz - p.pos.z) > 3;
  return moveToward(p, tx, tz, far, 0.6);
}

/** Drive a bit, then shoot if in range (or the shot clock is low), otherwise swing it to a random teammate. */
function ballHandlerIntent(s: GameState, p: PlayerState): Intent {
  const side = attackSide(p.team);
  const hoop = hoopCenter(side);
  const dist = Math.hypot(hoop.x - p.pos.x, hoop.z - p.pos.z);
  if (p.holdTime >= p.decisionAt) {
    if (dist < 7.6 || s.clock.shotClock < 3) {
      const r = (dist >= 7.24 ? p.data.ratings.three : p.data.ratings.shooting) / 100;
      return { ...idle(), action: { type: 'shoot', meter: 0.8 + nextGaussian(s.rng) * 0.15 * (1.3 - r) } };
    }
    const mates = s.players.filter((q) => q.team === p.team && q.idx !== p.idx);
    return { ...idle(), action: { type: 'pass', target: mates[nextInt(s.rng, mates.length)].idx } };
  }
  if (dist > 5) return moveToward(p, hoop.x - side * 4.5, p.pos.z * 0.6, false, 0.5);
  return idle();
}
