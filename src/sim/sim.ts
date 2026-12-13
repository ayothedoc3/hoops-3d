import {
  DT,
  HALF_L,
  HALF_W,
  PLAYER_RADIUS,
  RIM_HEIGHT,
  attackSide,
  hoopCenter,
  otherTeam,
  type Side,
} from './constants';
import { aiIntent, offenseSpot, type Intent } from './ai';
import { crossedRimDown, passLaunchVelocity, shotLaunchVelocity, stepBall } from './physics';
import { createRng, nextGaussian, nextRange } from './rng';
import { DEFAULT_CLOCK, advancePeriod, createClock, isOutOfBounds, pointsForShot, tickClock } from './rules';
import { METER_MAX, SHOT_ARC_DEG, SHOT_METER_SECONDS, contestFactor, shotErrorSigma, shotQuality } from './shooting';
import type {
  ClockConfig,
  GameConfig,
  GameEvent,
  GameState,
  InputFrame,
  PlayerState,
  PlayerStats,
  TeamData,
  TeamId,
} from './types';

export const JOG_SPEED = 4.2;
export const SPRINT_SPEED = 6.8;
export const ACCEL = 18;
export const INBOUND_DELAY = 1.2;

export interface GameOptions {
  seed?: number;
  humanTeam?: TeamId | null;
  clock?: Partial<ClockConfig>;
}

function emptyStats(): PlayerStats {
  return { pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, reb: 0, tov: 0 };
}

export function createGame(home: TeamData, away: TeamData, opts: GameOptions = {}): GameState {
  const config: GameConfig = {
    seed: opts.seed ?? 1,
    humanTeam: opts.humanTeam === undefined ? 0 : opts.humanTeam,
    clock: { ...DEFAULT_CLOCK, ...(opts.clock ?? {}) },
  };
  const teams: [TeamData, TeamData] = [home, away];
  const players: PlayerState[] = [];
  for (const team of [0, 1] as TeamId[]) {
    for (let slot = 0; slot < 5; slot++) {
      const data = teams[team].roster[slot];
      if (!data) throw new Error('Team ' + teams[team].abbr + ' needs at least 5 players');
      players.push({
        idx: players.length,
        team,
        slot,
        data,
        pos: { x: 0, y: 0, z: 0 },
        vel: { x: 0, y: 0, z: 0 },
        facing: team === 0 ? 0 : Math.PI,
        holdTime: 0,
        decisionAt: 0,
        stats: emptyStats(),
      });
    }
  }
  return {
    tick: 0,
    time: 0,
    rng: createRng(config.seed),
    config,
    teams,
    players,
    ball: {
      pos: { x: 0, y: 1, z: 0 },
      vel: { x: 0, y: 0, z: 0 },
      mode: 'dead',
      holder: -1,
      lastHolder: -1,
      lastTouchTeam: 0,
      shot: null,
      passTarget: -1,
      noCatchUntil: 0,
      fromShot: false,
      rimTouched: false,
    },
    clock: createClock(config.clock),
    score: [0, 0],
    possession: 0,
    controlled: -1,
    shotMeter: -1,
    deadUntil: 0,
    nextPossession: 0,
  };
}

/** Advance the game by one fixed step (DT). Pure function of (state, input): same inputs, same result. */
export function stepGame(s: GameState, input?: InputFrame | null): GameEvent[] {
  const ev: GameEvent[] = [];
  if (s.clock.final) return ev;
  s.tick += 1;
  s.time = s.tick * DT;
  const b = s.ball;
  if (b.mode === 'dead' && s.time >= s.deadUntil) inbound(s, s.nextPossession);

  if (input && input.switchPlayer && s.controlled >= 0 && !(b.mode === 'held' && b.holder === s.controlled)) {
    switchControl(s);
  }

  const intents: Intent[] = s.players.map((p) =>
    input && p.idx === s.controlled ? humanIntent(s, p, input) : aiIntent(s, p),
  );

  for (const p of s.players) {
    const a = intents[p.idx].action;
    if (!a || b.mode !== 'held' || b.holder !== p.idx) continue;
    if (a.type === 'shoot') shoot(s, p, a.meter, ev);
    else passBall(s, p, a.target, ev);
  }

  movePlayers(s, intents);
  updateBall(s, ev);
  updateClocks(s, ev);
  return ev;
}

function humanIntent(s: GameState, p: PlayerState, input: InputFrame): Intent {
  const it: Intent = { moveX: input.moveX, moveZ: input.moveZ, sprint: input.sprint, action: null };
  const b = s.ball;
  if (!(b.mode === 'held' && b.holder === p.idx)) {
    s.shotMeter = -1;
    return it;
  }
  if (s.shotMeter < 0) {
    if (input.shoot) s.shotMeter = 0;
  } else if (input.shoot) {
    s.shotMeter += DT / SHOT_METER_SECONDS;
    if (s.shotMeter >= METER_MAX) it.action = { type: 'shoot', meter: s.shotMeter };
  } else {
    it.action = { type: 'shoot', meter: s.shotMeter };
  }
  if (s.shotMeter >= 0) {
    // Feet planted while gathering for the shot.
    it.moveX = 0;
    it.moveZ = 0;
  }
  if (!it.action && input.pass && s.shotMeter < 0) {
    const t = pickPassTarget(s, p, input);
    if (t >= 0) it.action = { type: 'pass', target: t };
  }
  return it;
}

/** Teammate most in the direction the stick is pointing (or facing), lightly preferring closer ones. */
export function pickPassTarget(s: GameState, p: PlayerState, input: InputFrame): number {
  let dx = input.moveX;
  let dz = input.moveZ;
  if (Math.hypot(dx, dz) < 0.1) {
    dx = Math.cos(p.facing);
    dz = Math.sin(p.facing);
  }
  const dl = Math.hypot(dx, dz);
  dx /= dl;
  dz /= dl;
  let best = -1;
  let bestScore = -Infinity;
  for (const q of s.players) {
    if (q.team !== p.team || q.idx === p.idx) continue;
    const tx = q.pos.x - p.pos.x;
    const tz = q.pos.z - p.pos.z;
    const d = Math.hypot(tx, tz) || 1;
    const score = (dx * tx + dz * tz) / d - d * 0.02;
    if (score > bestScore) {
      bestScore = score;
      best = q.idx;
    }
  }
  return best;
}

function switchControl(s: GameState): void {
  const team = s.config.humanTeam;
  if (team === null) return;
  let best = -1;
  let bestD = Infinity;
  for (const p of s.players) {
    if (p.team !== team || p.idx === s.controlled) continue;
    const d = Math.hypot(p.pos.x - s.ball.pos.x, p.pos.z - s.ball.pos.z);
    if (d < bestD) {
      bestD = d;
      best = p.idx;
    }
  }
  if (best >= 0) s.controlled = best;
}

function nearestOpponentDistance(s: GameState, p: PlayerState): number {
  let best = Infinity;
  for (const q of s.players) {
    if (q.team === p.team) continue;
    best = Math.min(best, Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z));
  }
  return best;
}

function shoot(s: GameState, p: PlayerState, meter: number, ev: GameEvent[]): void {
  const b = s.ball;
  const side = attackSide(p.team);
  const hoop = hoopCenter(side);
  const dx = hoop.x - p.pos.x;
  const dz = hoop.z - p.pos.z;
  const dist = Math.hypot(dx, dz);
  p.facing = Math.atan2(dz, dx);
  const points = pointsForShot(p.pos, side);
  const quality = shotQuality(meter);
  const rating = points === 3 ? p.data.ratings.three : p.data.ratings.shooting;
  const sigma = shotErrorSigma(dist, rating, quality) * contestFactor(nearestOpponentDistance(s, p));
  const target = {
    x: hoop.x + nextGaussian(s.rng) * sigma,
    y: hoop.y,
    z: hoop.z + nextGaussian(s.rng) * sigma * 0.8,
  };
  const from = {
    x: p.pos.x + Math.cos(p.facing) * 0.25,
    y: p.data.heightM + 0.35,
    z: p.pos.z + Math.sin(p.facing) * 0.25,
  };
  b.pos = from;
  b.vel = shotLaunchVelocity(from, target, SHOT_ARC_DEG);
  b.mode = 'shot';
  b.holder = -1;
  b.lastHolder = p.idx;
  b.lastTouchTeam = p.team;
  b.noCatchUntil = s.time + 0.5;
  b.fromShot = false;
  b.rimTouched = false;
  b.shot = { shooter: p.idx, team: p.team, points, touchedRim: false, quality };
  p.stats.fga += 1;
  if (points === 3) p.stats.tpa += 1;
  if (p.idx === s.controlled) s.shotMeter = -1;
  ev.push({ type: 'shot', team: p.team, shooter: p.idx, points, quality, meter });
}

function passBall(s: GameState, p: PlayerState, target: number, ev: GameEvent[]): void {
  const b = s.ball;
  const r = s.players[target];
  const d = Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z);
  const t = Math.min(0.85, Math.max(0.25, d / 13));
  p.facing = Math.atan2(r.pos.z - p.pos.z, r.pos.x - p.pos.x);
  const from = { x: p.pos.x + Math.cos(p.facing) * 0.3, y: 1.3, z: p.pos.z + Math.sin(p.facing) * 0.3 };
  const to = { x: r.pos.x + r.vel.x * t, y: 1.3, z: r.pos.z + r.vel.z * t };
  b.pos = from;
  b.vel = passLaunchVelocity(from, to, t);
  b.mode = 'pass';
  b.holder = -1;
  b.lastHolder = p.idx;
  b.lastTouchTeam = p.team;
  b.passTarget = target;
  b.noCatchUntil = s.time + 0.3;
  b.fromShot = false;
  ev.push({ type: 'pass', from: p.idx, to: target });
}

function speedFor(p: PlayerState, sprint: boolean): number {
  return (sprint ? SPRINT_SPEED : JOG_SPEED) * (0.75 + p.data.ratings.speed / 400);
}

function movePlayers(s: GameState, intents: Intent[]): void {
  const maxDv = ACCEL * DT;
  for (const p of s.players) {
    const it = intents[p.idx];
    let mx = it.moveX;
    let mz = it.moveZ;
    const m = Math.hypot(mx, mz);
    if (m > 1) {
      mx /= m;
      mz /= m;
    }
    const sp = speedFor(p, it.sprint);
    let dvx = mx * sp - p.vel.x;
    let dvz = mz * sp - p.vel.z;
    const dl = Math.hypot(dvx, dvz);
    if (dl > maxDv) {
      dvx *= maxDv / dl;
      dvz *= maxDv / dl;
    }
    p.vel.x += dvx;
    p.vel.z += dvz;
    p.pos.x += p.vel.x * DT;
    p.pos.z += p.vel.z * DT;
    const lim = p.idx === s.controlled ? 0.8 : 0.3;
    if (Math.abs(p.pos.x) > HALF_L + lim) {
      p.pos.x = Math.sign(p.pos.x) * (HALF_L + lim);
      p.vel.x = 0;
    }
    if (Math.abs(p.pos.z) > HALF_W + lim) {
      p.pos.z = Math.sign(p.pos.z) * (HALF_W + lim);
      p.vel.z = 0;
    }
    if (Math.hypot(p.vel.x, p.vel.z) > 0.4) p.facing = Math.atan2(p.vel.z, p.vel.x);
  }
  separatePlayers(s);
}

function separatePlayers(s: GameState): void {
  const ps = s.players;
  const minD = PLAYER_RADIUS * 2;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const c = ps[j];
      const dx = c.pos.x - a.pos.x;
      const dz = c.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d >= minD) continue;
      // Deterministic fallback direction for exactly overlapping players.
      const nx = d > 1e-6 ? dx / d : 1;
      const nz = d > 1e-6 ? dz / d : 0;
      const push = (minD - d) / 2;
      a.pos.x -= nx * push;
      a.pos.z -= nz * push;
      c.pos.x += nx * push;
      c.pos.z += nz * push;
    }
  }
}

function updateBall(s: GameState, ev: GameEvent[]): void {
  const b = s.ball;
  if (b.mode === 'dead') return;
  if (b.mode === 'held') {
    const p = s.players[b.holder];
    p.holdTime += DT;
    const charging = p.idx === s.controlled && s.shotMeter >= 0;
    const fx = Math.cos(p.facing);
    const fz = Math.sin(p.facing);
    if (charging) {
      b.pos = { x: p.pos.x + fx * 0.2, y: p.data.heightM + 0.15, z: p.pos.z + fz * 0.2 };
    } else {
      // Dribble: ball bounces beside the strong hand.
      const bounce = Math.abs(Math.sin(s.time * 7));
      b.pos = { x: p.pos.x + fx * 0.35 - fz * 0.2, y: 0.15 + bounce * 0.8, z: p.pos.z + fz * 0.35 + fx * 0.2 };
    }
    b.vel = { x: p.vel.x, y: 0, z: p.vel.z };
    if (isOutOfBounds(p.pos)) turnover(s, p.team, 'out of bounds', ev, p.idx);
    return;
  }

  const prev = { ...b.pos };
  const c = stepBall(b, DT);
  if (c.rim) {
    b.rimTouched = true;
    if (b.shot) b.shot.touchedRim = true;
  }
  for (const side of [1, -1] as Side[]) {
    if (crossedRimDown(prev, b.pos, side)) {
      scoreBasket(s, side, ev);
      return;
    }
  }
  if (b.mode === 'shot' && b.vel.y < 0 && b.pos.y < RIM_HEIGHT - 0.25) {
    ev.push({ type: 'miss', team: b.shot ? b.shot.team : b.lastTouchTeam, shooter: b.shot ? b.shot.shooter : -1 });
    b.mode = 'loose';
    b.fromShot = true;
    b.shot = null;
  } else if (b.mode === 'pass' && c.floor) {
    b.mode = 'loose';
  }
  if ((b.mode === 'loose' || b.mode === 'pass') && isOutOfBounds(b.pos) && b.pos.y < 2.5) {
    turnover(s, b.lastTouchTeam, 'out of bounds', ev, -1);
    return;
  }
  if (b.mode === 'loose' || b.mode === 'pass') tryCatch(s, ev);
}

function scoreBasket(s: GameState, side: Side, ev: GameEvent[]): void {
  const b = s.ball;
  const team: TeamId = side === 1 ? 0 : 1;
  const ownShot = b.shot !== null && b.shot.team === team;
  const points = ownShot && b.shot ? b.shot.points : 2;
  let shooter = -1;
  if (ownShot && b.shot) shooter = b.shot.shooter;
  else if (b.lastHolder >= 0 && s.players[b.lastHolder].team === team) shooter = b.lastHolder;
  s.score[team] += points;
  if (shooter >= 0) {
    const st = s.players[shooter].stats;
    st.pts += points;
    st.fgm += 1;
    if (points === 3) st.tpm += 1;
  }
  ev.push({ type: 'score', team, points, shooter });
  deadBall(s, otherTeam(team), INBOUND_DELAY);
}

function tryCatch(s: GameState, ev: GameEvent[]): void {
  const b = s.ball;
  let best = -1;
  let bestD = Infinity;
  for (const q of s.players) {
    if (q.idx === b.lastHolder && s.time < b.noCatchUntil) continue;
    const hd = Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z);
    const reach = q.data.heightM * 1.33 + (b.mode === 'loose' ? 0.45 : 0.2);
    const radius = b.mode === 'pass' ? (q.idx === b.passTarget ? 0.9 : 0.45) : 0.75;
    if (hd < radius && b.pos.y < reach && hd < bestD) {
      best = q.idx;
      bestD = hd;
    }
  }
  if (best >= 0) gainPossession(s, best, ev);
}

function gainPossession(s: GameState, idx: number, ev: GameEvent[]): void {
  const b = s.ball;
  const q = s.players[idx];
  const cfg = s.config.clock;
  const changed = q.team !== s.possession;
  if (b.fromShot) q.stats.reb += 1;
  if (changed) {
    s.possession = q.team;
    s.clock.shotClock = cfg.shotClockSeconds;
    ev.push({ type: 'possession', team: q.team, reason: b.fromShot ? 'rebound' : b.mode === 'pass' ? 'steal' : 'loose' });
  } else if (b.fromShot) {
    if (b.rimTouched) s.clock.shotClock = Math.max(s.clock.shotClock, cfg.offensiveReboundReset);
    ev.push({ type: 'possession', team: q.team, reason: 'rebound' });
  }
  b.mode = 'held';
  b.holder = idx;
  b.lastHolder = idx;
  b.lastTouchTeam = q.team;
  b.shot = null;
  b.fromShot = false;
  b.rimTouched = false;
  b.passTarget = -1;
  q.holdTime = 0;
  q.decisionAt = nextRange(s.rng, 0.8, 2.6);
  if (s.config.humanTeam === q.team) s.controlled = idx;
}

function turnover(s: GameState, team: TeamId, reason: 'shot clock' | 'out of bounds', ev: GameEvent[], player: number): void {
  if (player >= 0) s.players[player].stats.tov += 1;
  ev.push({ type: 'turnover', team, reason });
  deadBall(s, otherTeam(team), 1.0);
}

function deadBall(s: GameState, next: TeamId, delay: number): void {
  const b = s.ball;
  b.mode = 'dead';
  b.holder = -1;
  b.shot = null;
  b.passTarget = -1;
  b.vel = { x: 0, y: 0, z: 0 };
  s.deadUntil = s.time + delay;
  s.nextPossession = next;
  s.shotMeter = -1;
}

/** Reset to a simple half-court set and hand the ball to the point guard. */
export function inbound(s: GameState, team: TeamId): void {
  const side = attackSide(team);
  const hoop = hoopCenter(side);
  for (const p of s.players) {
    if (p.team !== team) continue;
    const spot = offenseSpot(team, p.slot);
    p.pos = { x: p.slot === 0 ? hoop.x - side * 11.5 : spot.x, y: 0, z: spot.z };
    p.vel = { x: 0, y: 0, z: 0 };
    p.facing = side === 1 ? 0 : Math.PI;
  }
  for (const p of s.players) {
    if (p.team === team) continue;
    const man = s.players.find((q) => q.team === team && q.slot === p.slot);
    if (!man) continue;
    const dx = hoop.x - man.pos.x;
    const dz = hoop.z - man.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    p.pos = { x: man.pos.x + (dx / d) * 1.6, y: 0, z: man.pos.z + (dz / d) * 1.6 };
    p.vel = { x: 0, y: 0, z: 0 };
    p.facing = Math.atan2(-dz, -dx);
  }
  const handler = s.players.find((p) => p.team === team && p.slot === 0);
  if (!handler) return;
  const b = s.ball;
  s.possession = team;
  s.clock.shotClock = s.config.clock.shotClockSeconds;
  b.mode = 'held';
  b.holder = handler.idx;
  b.lastHolder = handler.idx;
  b.lastTouchTeam = team;
  b.shot = null;
  b.fromShot = false;
  b.rimTouched = false;
  b.passTarget = -1;
  handler.holdTime = 0;
  handler.decisionAt = nextRange(s.rng, 0.8, 2.6);
  const human = s.config.humanTeam;
  if (human !== null) {
    const pg = s.players.find((p) => p.team === human && p.slot === 0);
    s.controlled = human === team ? handler.idx : pg ? pg.idx : -1;
  }
}

function updateClocks(s: GameState, ev: GameEvent[]): void {
  const b = s.ball;
  if (b.mode === 'dead') return;
  const t = tickClock(s.clock, DT, b.mode !== 'shot');
  if (t.quarterEnded) {
    ev.push({ type: 'quarterEnd', quarter: s.clock.quarter });
    const res = advancePeriod(s.clock, s.config.clock, s.score[0] === s.score[1]);
    if (res === 'final') {
      deadBall(s, s.possession, 0);
      ev.push({ type: 'gameEnd', score: [s.score[0], s.score[1]] });
    } else {
      // Simplified: possession alternates by period.
      deadBall(s, ((s.clock.quarter - 1) % 2) as TeamId, 2.0);
    }
  } else if (t.shotClockExpired) {
    const holder = b.mode === 'held' ? b.holder : -1;
    turnover(s, s.possession, 'shot clock', ev, holder);
  }
}

/** FNV-1a hash of everything that evolves during a game. Used by determinism tests and future replays. */
export function checksum(s: GameState): string {
  const data = JSON.stringify({
    t: s.tick,
    r: s.rng.seed,
    p: s.players.map((p) => [p.pos, p.vel, p.facing, p.holdTime, p.stats]),
    b: s.ball,
    c: s.clock,
    sc: s.score,
    po: s.possession,
    ct: s.controlled,
    m: s.shotMeter,
  });
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    h ^= data.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Small OO wrapper used by the browser front end. */
export class GameSim {
  readonly state: GameState;
  constructor(home: TeamData, away: TeamData, opts: GameOptions = {}) {
    this.state = createGame(home, away, opts);
  }
  step(input?: InputFrame | null): GameEvent[] {
    return stepGame(this.state, input);
  }
}
