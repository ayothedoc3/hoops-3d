import {
  BACKBOARD_BOTTOM,
  BACKBOARD_FROM_BASELINE,
  BACKBOARD_HEIGHT,
  BACKBOARD_THICKNESS,
  BACKBOARD_WIDTH,
  BALL_RADIUS,
  GRAVITY,
  HALF_L,
  RIM_HEIGHT,
  RIM_RADIUS,
  RIM_TUBE,
  hoopCenter,
  type Side,
} from './constants';
import type { Vec3 } from './types';

export const FLOOR_RESTITUTION = 0.78;
export const FLOOR_FRICTION = 0.92;
export const RIM_RESTITUTION = 0.55;
export const BOARD_RESTITUTION = 0.62;
export const SUBSTEPS = 4;

export interface BallBody {
  pos: Vec3;
  vel: Vec3;
}

export interface Contacts {
  floor: boolean;
  rim: boolean;
  backboard: boolean;
}

const SIDES: readonly Side[] = [1, -1];

/** Advance the ball by dt with gravity and floor/backboard/rim collisions. */
export function stepBall(b: BallBody, dt: number): Contacts {
  const c: Contacts = { floor: false, rim: false, backboard: false };
  const h = dt / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS; i++) {
    // Exact ballistic update for constant gravity.
    b.pos.x += b.vel.x * h;
    b.pos.z += b.vel.z * h;
    b.pos.y += b.vel.y * h - 0.5 * GRAVITY * h * h;
    b.vel.y -= GRAVITY * h;

    if (b.pos.y <= BALL_RADIUS) {
      b.pos.y = BALL_RADIUS;
      if (b.vel.y < 0) {
        b.vel.y = -b.vel.y * FLOOR_RESTITUTION;
        if (b.vel.y < 0.5) b.vel.y = 0;
        b.vel.x *= FLOOR_FRICTION;
        b.vel.z *= FLOOR_FRICTION;
      } else if (b.vel.y === 0) {
        // Rolling friction.
        b.vel.x *= 1 - 1.5 * h;
        b.vel.z *= 1 - 1.5 * h;
      }
      c.floor = true;
    }
    for (const side of SIDES) {
      if (collideBackboard(b, side)) c.backboard = true;
      if (collideRim(b, side)) c.rim = true;
    }
  }
  return c;
}

/** Backboard as a thin axis-aligned slab. Edges are treated as flat (good enough for now). */
export function collideBackboard(b: BallBody, side: Side): boolean {
  const face = HALF_L - BACKBOARD_FROM_BASELINE;
  const lx = side * b.pos.x;
  if (lx + BALL_RADIUS < face || lx - BALL_RADIUS > face + BACKBOARD_THICKNESS) return false;
  if (Math.abs(b.pos.z) > BACKBOARD_WIDTH / 2) return false;
  if (b.pos.y < BACKBOARD_BOTTOM || b.pos.y > BACKBOARD_BOTTOM + BACKBOARD_HEIGHT) return false;
  const lv = side * b.vel.x;
  if (lx < face + BACKBOARD_THICKNESS / 2) {
    if (lv <= 0) return false;
    b.pos.x = side * (face - BALL_RADIUS);
  } else {
    if (lv >= 0) return false;
    b.pos.x = side * (face + BACKBOARD_THICKNESS + BALL_RADIUS);
  }
  b.vel.x = -b.vel.x * BOARD_RESTITUTION;
  return true;
}

/** Rim as a torus: find the closest point on the rim circle and push the ball out along that normal. */
export function collideRim(b: BallBody, side: Side): boolean {
  const c = hoopCenter(side);
  const dx = b.pos.x - c.x;
  const dz = b.pos.z - c.z;
  const hd = Math.hypot(dx, dz);
  if (hd < 1e-9) return false;
  const qx = c.x + (dx / hd) * RIM_RADIUS;
  const qz = c.z + (dz / hd) * RIM_RADIUS;
  const nx = b.pos.x - qx;
  const ny = b.pos.y - c.y;
  const nz = b.pos.z - qz;
  const d = Math.hypot(nx, ny, nz);
  const minD = BALL_RADIUS + RIM_TUBE;
  if (d >= minD || d < 1e-9) return false;
  const ux = nx / d;
  const uy = ny / d;
  const uz = nz / d;
  const push = minD - d;
  b.pos.x += ux * push;
  b.pos.y += uy * push;
  b.pos.z += uz * push;
  const vn = b.vel.x * ux + b.vel.y * uy + b.vel.z * uz;
  if (vn < 0) {
    const k = (1 + RIM_RESTITUTION) * vn;
    b.vel.x = (b.vel.x - k * ux) * 0.95;
    b.vel.y = (b.vel.y - k * uy) * 0.95;
    b.vel.z = (b.vel.z - k * uz) * 0.95;
  }
  return true;
}

/** True if the ball centre went down through the rim plane inside the rim between prev and cur. */
export function crossedRimDown(prev: Vec3, cur: Vec3, side: Side): boolean {
  if (!(prev.y >= RIM_HEIGHT && cur.y < RIM_HEIGHT)) return false;
  const t = (prev.y - RIM_HEIGHT) / (prev.y - cur.y);
  const x = prev.x + (cur.x - prev.x) * t;
  const z = prev.z + (cur.z - prev.z) * t;
  const c = hoopCenter(side);
  return Math.hypot(x - c.x, z - c.z) < RIM_RADIUS - BALL_RADIUS * 0.3;
}

/** Launch velocity that hits 'to' from 'from' with the given launch angle (raised if needed). */
export function shotLaunchVelocity(from: Vec3, to: Vec3, arcDeg: number): Vec3 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dy = to.y - from.y;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) return { x: dx, y: Math.sqrt(2 * GRAVITY * (Math.max(dy, 0) + 0.4)), z: dz };
  let a = (arcDeg * Math.PI) / 180;
  while (d * Math.tan(a) - dy <= 0.05 && a < 1.5) a += 0.02;
  const cos = Math.cos(a);
  const v = Math.sqrt((GRAVITY * d * d) / (2 * cos * cos * (d * Math.tan(a) - dy)));
  return { x: (dx / d) * v * cos, y: v * Math.sin(a), z: (dz / d) * v * cos };
}

/** Launch velocity that reaches 'to' after exactly t seconds. */
export function passLaunchVelocity(from: Vec3, to: Vec3, t: number): Vec3 {
  return {
    x: (to.x - from.x) / t,
    y: (to.y - from.y) / t + 0.5 * GRAVITY * t,
    z: (to.z - from.z) / t,
  };
}
