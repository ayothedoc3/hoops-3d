import { describe, expect, it } from 'vitest';
import {
  BACKBOARD_FROM_BASELINE,
  BALL_RADIUS,
  DT,
  HALF_L,
  RIM_RADIUS,
  RIM_TUBE,
  hoopCenter,
} from '../src/sim/constants';
import { crossedRimDown, shotLaunchVelocity, stepBall, type BallBody } from '../src/sim/physics';

function ball(x: number, y: number, z: number, vx = 0, vy = 0, vz = 0): BallBody {
  return { pos: { x, y, z }, vel: { x: vx, y: vy, z: vz } };
}

describe('ball physics', () => {
  it('falls under gravity like a parabola', () => {
    const b = ball(0, 5, 0);
    for (let i = 0; i < 30; i++) stepBall(b, DT); // 0.5 s
    expect(b.pos.y).toBeCloseTo(5 - 0.5 * 9.81 * 0.25, 6);
  });

  it('bounces on the floor, loses energy and comes to rest', () => {
    const b = ball(0, 2, 0);
    let maxAfterFirst = 0;
    let bounced = false;
    for (let i = 0; i < 900; i++) {
      const c = stepBall(b, DT);
      if (c.floor) bounced = true;
      if (bounced) maxAfterFirst = Math.max(maxAfterFirst, b.pos.y);
      expect(b.pos.y).toBeGreaterThanOrEqual(BALL_RADIUS - 1e-9);
    }
    expect(bounced).toBe(true);
    expect(maxAfterFirst).toBeLessThan(2);
    expect(maxAfterFirst).toBeGreaterThan(0.8);
    expect(b.vel.y).toBe(0);
    expect(b.pos.y).toBeCloseTo(BALL_RADIUS, 9);
  });

  it('rebounds off the backboard', () => {
    const face = HALF_L - BACKBOARD_FROM_BASELINE;
    const b = ball(face - 1, 3.4, 0.1, 6, 0, 0);
    let hit = false;
    for (let i = 0; i < 30; i++) {
      const c = stepBall(b, DT);
      if (c.backboard) hit = true;
      expect(b.pos.x).toBeLessThanOrEqual(face - BALL_RADIUS + 1e-9);
    }
    expect(hit).toBe(true);
    expect(b.vel.x).toBeLessThan(0);
  });

  it('works for the backboard at the other end too', () => {
    const face = HALF_L - BACKBOARD_FROM_BASELINE;
    const b = ball(-(face - 1), 3.4, 0, -6, 0, 0);
    for (let i = 0; i < 30; i++) stepBall(b, DT);
    expect(b.vel.x).toBeGreaterThan(0);
    expect(b.pos.x).toBeGreaterThanOrEqual(-(face - BALL_RADIUS) - 1e-9);
  });

  it('deflects off the rim instead of passing through it', () => {
    const h = hoopCenter(1);
    // Drop straight onto the front of the rim.
    const b = ball(h.x - RIM_RADIUS, h.y + 1, 0);
    let rimHit = false;
    let minDist = Infinity;
    for (let i = 0; i < 90; i++) {
      const c = stepBall(b, DT);
      if (c.rim) rimHit = true;
      const dx = b.pos.x - h.x;
      const dz = b.pos.z - h.z;
      const hd = Math.hypot(dx, dz);
      const d = Math.hypot(hd - RIM_RADIUS, b.pos.y - h.y);
      minDist = Math.min(minDist, d);
    }
    expect(rimHit).toBe(true);
    expect(minDist).toBeGreaterThan(BALL_RADIUS + RIM_TUBE - 0.02);
  });

  it('a perfectly aimed shot drops through the hoop', () => {
    for (const side of [1, -1] as const) {
      for (const dist of [2, 4.5, 6, 7.5, 9]) {
        const h = hoopCenter(side);
        const from = { x: h.x - side * dist, y: 2.3, z: 0.5 };
        const b: BallBody = { pos: { ...from }, vel: shotLaunchVelocity(from, h, 52) };
        let made = false;
        for (let i = 0; i < 240 && !made; i++) {
          const prev = { ...b.pos };
          stepBall(b, DT);
          made = crossedRimDown(prev, b.pos, side);
        }
        expect(made, 'side ' + side + ' dist ' + dist).toBe(true);
      }
    }
  });

  it('does not count a ball going up through the rim', () => {
    const h = hoopCenter(1);
    expect(crossedRimDown({ x: h.x, y: h.y - 0.1, z: 0 }, { x: h.x, y: h.y + 0.1, z: 0 }, 1)).toBe(false);
    expect(crossedRimDown({ x: h.x, y: h.y + 0.1, z: 0 }, { x: h.x, y: h.y - 0.1, z: 0 }, 1)).toBe(true);
    expect(crossedRimDown({ x: h.x + 0.5, y: h.y + 0.1, z: 0 }, { x: h.x + 0.5, y: h.y - 0.1, z: 0 }, 1)).toBe(false);
  });
});
