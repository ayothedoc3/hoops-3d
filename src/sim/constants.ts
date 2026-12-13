import type { TeamId, Vec3 } from './types';

// Units: metres, seconds. x runs along the court length, z across it, y is up.
export const DT = 1 / 60;
export const GRAVITY = 9.81;

export const COURT_LENGTH = 28.65;
export const COURT_WIDTH = 15.24;
export const HALF_L = COURT_LENGTH / 2;
export const HALF_W = COURT_WIDTH / 2;

export const RIM_HEIGHT = 3.048;
export const RIM_RADIUS = 0.2286;
export const RIM_TUBE = 0.01;
export const RIM_FROM_BASELINE = 1.575;
export const BALL_RADIUS = 0.12;

export const BACKBOARD_FROM_BASELINE = 1.22;
export const BACKBOARD_WIDTH = 1.83;
export const BACKBOARD_HEIGHT = 1.07;
export const BACKBOARD_BOTTOM = 2.9;
export const BACKBOARD_THICKNESS = 0.05;

export const THREE_PT_RADIUS = 7.24;
export const CORNER_THREE_Z = 6.71;
/** Distance from the baseline where the straight corner-three line meets the arc. */
export const CORNER_THREE_LENGTH = RIM_FROM_BASELINE + Math.sqrt(THREE_PT_RADIUS ** 2 - CORNER_THREE_Z ** 2);
export const KEY_WIDTH = 4.88;
export const KEY_LENGTH = 5.79;
export const CENTER_CIRCLE_RADIUS = 1.83;
export const RESTRICTED_RADIUS = 1.22;

export const PLAYER_RADIUS = 0.35;

/** +1 = the hoop at +x, -1 = the hoop at -x. */
export type Side = 1 | -1;

/** MVP simplification: teams don't switch ends at half time. */
export function attackSide(team: TeamId): Side {
  return team === 0 ? 1 : -1;
}

export function otherTeam(team: TeamId): TeamId {
  return team === 0 ? 1 : 0;
}

export function hoopCenter(side: Side): Vec3 {
  return { x: side * (HALF_L - RIM_FROM_BASELINE), y: RIM_HEIGHT, z: 0 };
}
