// Shared data types for the simulation core. Nothing in src/sim may import Three.js or touch the DOM.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type TeamId = 0 | 1;
export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C' | 'G' | 'F';

/** Ratings run 0-99. Only a few are used by the MVP; the rest are there for later milestones. */
export interface PlayerRatings {
  speed: number;
  shooting: number;
  three: number;
  passing: number;
  rebounding: number;
  defense: number;
}

export interface PlayerData {
  id: string;
  name: string;
  number: number;
  position: Position;
  heightM: number;
  ratings: PlayerRatings;
}

export interface TeamData {
  id: string;
  city: string;
  name: string;
  abbr: string;
  colors: { primary: string; secondary: string };
  roster: PlayerData[];
}

export interface PlayerStats {
  pts: number;
  fga: number;
  fgm: number;
  tpa: number;
  tpm: number;
  reb: number;
  tov: number;
}

export interface PlayerState {
  idx: number;
  team: TeamId;
  /** 0-4, lineup slot. Also used for man-to-man matchups. */
  slot: number;
  data: PlayerData;
  pos: Vec3;
  vel: Vec3;
  /** Facing angle in the x/z plane: direction (cos f, sin f). */
  facing: number;
  holdTime: number;
  decisionAt: number;
  stats: PlayerStats;
}

export type BallMode = 'held' | 'shot' | 'pass' | 'loose' | 'dead';

export interface ShotInfo {
  shooter: number;
  team: TeamId;
  points: 2 | 3;
  touchedRim: boolean;
  quality: number;
}

export interface BallState {
  pos: Vec3;
  vel: Vec3;
  mode: BallMode;
  holder: number;
  lastHolder: number;
  lastTouchTeam: TeamId;
  shot: ShotInfo | null;
  passTarget: number;
  /** lastHolder can't re-catch the ball before this sim time. */
  noCatchUntil: number;
  /** Loose ball came off a shot (so a catch is a rebound). */
  fromShot: boolean;
  rimTouched: boolean;
}

export interface ClockConfig {
  quarters: number;
  quarterSeconds: number;
  overtimeSeconds: number;
  shotClockSeconds: number;
  offensiveReboundReset: number;
}

export interface ClockState {
  quarter: number;
  gameTime: number;
  shotClock: number;
  final: boolean;
}

export interface GameConfig {
  seed: number;
  /** Team the keyboard controls, or null for CPU vs CPU (headless). */
  humanTeam: TeamId | null;
  clock: ClockConfig;
}

export interface InputFrame {
  /** -1..1, world x (screen right with the broadcast camera). */
  moveX: number;
  /** -1..1, world z (towards the camera). */
  moveZ: number;
  sprint: boolean;
  /** Held while charging a shot; release fires it. */
  shoot: boolean;
  /** Edge-triggered. */
  pass: boolean;
  /** Edge-triggered. */
  switchPlayer: boolean;
}

export const NO_INPUT: InputFrame = { moveX: 0, moveZ: 0, sprint: false, shoot: false, pass: false, switchPlayer: false };

export interface RngState {
  seed: number;
}

export type GameEvent =
  | { type: 'score'; team: TeamId; points: number; shooter: number }
  | { type: 'shot'; team: TeamId; shooter: number; points: 2 | 3; quality: number; meter: number }
  | { type: 'miss'; team: TeamId; shooter: number }
  | { type: 'pass'; from: number; to: number }
  | { type: 'possession'; team: TeamId; reason: 'rebound' | 'steal' | 'loose' }
  | { type: 'turnover'; team: TeamId; reason: 'shot clock' | 'out of bounds' }
  | { type: 'quarterEnd'; quarter: number }
  | { type: 'gameEnd'; score: [number, number] };

export interface GameState {
  tick: number;
  time: number;
  rng: RngState;
  config: GameConfig;
  teams: [TeamData, TeamData];
  players: PlayerState[];
  ball: BallState;
  clock: ClockState;
  score: [number, number];
  /** Team on offense (or that last had the ball). */
  possession: TeamId;
  /** Index of the keyboard-controlled player, -1 if none. */
  controlled: number;
  /** -1 when not charging, otherwise 0..~1.2 */
  shotMeter: number;
  deadUntil: number;
  nextPossession: TeamId;
}
