import { createGame, stepGame } from './sim';
import type { ClockConfig, GameState, TeamData } from './types';

export interface GameResult {
  score: [number, number];
  ticks: number;
  state: GameState;
}

/** Run a full CPU-vs-CPU game with no rendering. Basis for box scores and batch validation later. */
export function simulateGame(
  home: TeamData,
  away: TeamData,
  seed: number,
  clock: Partial<ClockConfig> = {},
  maxTicks = 5_000_000,
): GameResult {
  const s = createGame(home, away, { seed, humanTeam: null, clock });
  while (!s.clock.final && s.tick < maxTicks) stepGame(s, null);
  return { score: [s.score[0], s.score[1]], ticks: s.tick, state: s };
}
