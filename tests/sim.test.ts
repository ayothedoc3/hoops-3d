import { describe, expect, it } from 'vitest';
import { TEAMS } from '../src/data/league';
import { DT, HALF_W, hoopCenter } from '../src/sim/constants';
import { simulateGame } from '../src/sim/headless';
import { checksum, createGame, stepGame } from '../src/sim/sim';
import { NO_INPUT, type GameEvent, type GameState, type InputFrame } from '../src/sim/types';

const [HOME, AWAY] = TEAMS;

function run(s: GameState, n: number, input: InputFrame | null = NO_INPUT): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...stepGame(s, input));
  return all;
}

describe('game setup', () => {
  it('starts with 10 players and team 0 inbounding', () => {
    const s = createGame(HOME, AWAY, { seed: 3 });
    expect(s.players).toHaveLength(10);
    stepGame(s, NO_INPUT);
    expect(s.ball.mode).toBe('held');
    expect(s.possession).toBe(0);
    expect(s.players[s.ball.holder].team).toBe(0);
    expect(s.controlled).toBe(s.ball.holder);
  });
});

describe('scoring', () => {
  it('a three-point shot dropping through the hoop scores 3 and flips possession', () => {
    const s = createGame(HOME, AWAY, { seed: 3 });
    stepGame(s, NO_INPUT);
    const h = hoopCenter(1);
    const shooter = s.ball.holder;
    s.ball.mode = 'shot';
    s.ball.holder = -1;
    s.ball.shot = { shooter, team: 0, points: 3, touchedRim: false, quality: 1 };
    s.ball.pos = { x: h.x, y: h.y + 0.6, z: 0 };
    s.ball.vel = { x: 0, y: 0, z: 0 };
    const ev = run(s, 30);
    expect(ev.some((e) => e.type === 'score' && e.team === 0 && e.points === 3)).toBe(true);
    expect(s.score).toEqual([3, 0]);
    expect(s.players[shooter].stats.pts).toBe(3);
    expect(s.players[shooter].stats.tpm).toBe(1);
    run(s, 90);
    expect(s.possession).toBe(1);
    expect(s.players[s.ball.holder].team).toBe(1);
  });

  it('a loose ball through the other hoop counts 2 for the team attacking it', () => {
    const s = createGame(HOME, AWAY, { seed: 3 });
    stepGame(s, NO_INPUT);
    const h = hoopCenter(-1);
    s.ball.mode = 'loose';
    s.ball.holder = -1;
    s.ball.pos = { x: h.x, y: h.y + 0.6, z: 0 };
    s.ball.vel = { x: 0, y: 0, z: 0 };
    run(s, 30);
    expect(s.score).toEqual([0, 2]);
  });
});

describe('shot clock', () => {
  it('a player who never shoots loses the ball on a violation', () => {
    const s = createGame(HOME, AWAY, { seed: 5 });
    const ev = run(s, 24 * 60 + 30);
    const v = ev.find((e) => e.type === 'turnover');
    expect(v).toEqual({ type: 'turnover', team: 0, reason: 'shot clock' });
    run(s, 70);
    expect(s.possession).toBe(1);
    expect(s.clock.shotClock).toBeGreaterThan(22);
  });
});

describe('out of bounds', () => {
  it('walking out with the ball is a turnover', () => {
    const s = createGame(HOME, AWAY, { seed: 5 });
    const ev = run(s, 300, { ...NO_INPUT, moveZ: 1, sprint: true });
    expect(ev.some((e) => e.type === 'turnover' && e.reason === 'out of bounds')).toBe(true);
    expect(s.players.every((p) => Math.abs(p.pos.z) <= HALF_W + 0.8 + 1e-9)).toBe(true);
  });
});

describe('passing and shooting from input', () => {
  it('pass button moves the ball to a teammate', () => {
    const s = createGame(HOME, AWAY, { seed: 9 });
    stepGame(s, NO_INPUT);
    const from = s.ball.holder;
    const ev = run(s, 1, { ...NO_INPUT, pass: true });
    expect(ev.some((e) => e.type === 'pass')).toBe(true);
    expect(s.ball.mode).toBe('pass');
    run(s, 90);
    expect(s.ball.mode).toBe('held');
    expect(s.ball.holder).not.toBe(from);
    expect(s.players[s.ball.holder].team).toBe(0);
    expect(s.controlled).toBe(s.ball.holder);
  });

  it('holding then releasing shoot fires a shot with the meter value', () => {
    const s = createGame(HOME, AWAY, { seed: 9 });
    stepGame(s, NO_INPUT);
    const frames = Math.round((0.8 * 0.9) / DT);
    run(s, frames + 1, { ...NO_INPUT, shoot: true });
    expect(s.shotMeter).toBeGreaterThan(0.7);
    const ev = run(s, 1, NO_INPUT);
    const shot = ev.find((e) => e.type === 'shot');
    expect(shot).toBeDefined();
    if (shot && shot.type === 'shot') expect(Math.abs(shot.meter - 0.8)).toBeLessThan(0.05);
    expect(s.ball.mode).toBe('shot');
  });
});

describe('determinism and headless play', () => {
  it('same seed and inputs give identical state', () => {
    const a = createGame(HOME, AWAY, { seed: 77, humanTeam: null });
    const b = createGame(HOME, AWAY, { seed: 77, humanTeam: null });
    for (let i = 0; i < 4000; i++) {
      stepGame(a, null);
      stepGame(b, null);
    }
    expect(checksum(a)).toBe(checksum(b));
    const c = createGame(HOME, AWAY, { seed: 78, humanTeam: null });
    for (let i = 0; i < 4000; i++) stepGame(c, null);
    expect(checksum(c)).not.toBe(checksum(a));
  });

  it('a CPU vs CPU game runs to a final with sane numbers', () => {
    const r = simulateGame(TEAMS[2], TEAMS[3], 2026, { quarterSeconds: 60 });
    const s = r.state;
    expect(s.clock.final).toBe(true);
    expect(r.score[0] + r.score[1]).toBeGreaterThan(10);
    expect(r.score[0]).not.toBe(r.score[1]);
    const pts = s.players.reduce((n, p) => n + p.stats.pts, 0);
    expect(pts).toBe(r.score[0] + r.score[1]);
    for (const p of s.players) {
      expect(Number.isFinite(p.pos.x) && Number.isFinite(p.pos.z)).toBe(true);
      expect(p.stats.fgm).toBeLessThanOrEqual(p.stats.fga);
    }
  });
});
