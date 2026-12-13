# Roadmap

How Hoops 3D gets from the current MVP to a complete basketball game. Each milestone is
roughly 3 or more hours of focused work. Every one has a goal, the part that's actually hard,
and checks that show it's done. Milestones within a stage can mostly be done in any order;
later stages assume the earlier ones.

Ground rules for every milestone:

- The sim core (`src/sim`) stays deterministic, with no Three.js or DOM imports. Same seed and
  inputs give the same checksum.
- `npm test` and `npm run build` pass. New rules or systems come with tests.
- Everything works offline, with no downloaded assets. Generate it or write it by hand.
- Teams, players and the league stay fictional.

---

## Stage 0: MVP (done)

- 3D arena: court markings drawn on a canvas, hoops with backboard, rim and net, stands with an instanced crowd.
- Ball physics: gravity, floor bounce with energy loss, backboard and torus-rim collisions, 4 sub-steps per tick.
- 5v5 procedural player figures with a simple walk cycle.
- User control: move, sprint, pass, and shoot with a timing meter. Control follows the ball; Q switches on defense.
- Scoring (2s and 3s, including corner threes), out of bounds, 24 s shot clock with a 14 s reset on offensive boards, quarters and overtime.
- Placeholder AI: fixed spacing spots, man-to-man positioning, a ball handler that drives, then shoots or passes at random.
- Deterministic fixed-step sim with a seeded RNG, headless full-game runner, per-player basic stats.
- 29 unit tests.

Known MVP simplifications, each fixed by a milestone below: teams don't switch ends; no fouls;
the clock stops on every dead ball; the shot model isn't calibrated (CPU teams shoot about 35%);
players pass through the ball; no jumping.

---

## Stage 1: Core gameplay

### M1. Ratings-driven shot model
**Goal:** Replace `shooting.ts` with a model where make probability comes from ratings, distance, shot type (catch-and-shoot, off the dribble, layup, dunk, floater), movement at release, contest and fatigue.
**Hard part:** The model has to produce believable percentages through the real ball physics, not by rolling a die. Error has to be built in launch space (speed, angle, side spin) and calibrated so the physics outcome matches target curves.
**Done when:**
- A test fires 10,000 uncontested shots per distance band per rating tier through `stepBall` and the make rate lands inside a target table (for example, a 75-rated shooter hits 58-64% from 1-3 m and 35-40% from three).
- Contested shots drop by a documented, tested amount.
- The human timing meter still matters: a perfect release beats a late one by a measured margin.

### M2. Animation and dribbling system
**Goal:** A procedural skeleton (hips, spine, arms, legs) with blended states: idle, jog, sprint, defensive stance, dribble (left and right hand), crossover, gather, jump shot, layup, pass, catch.
**Hard part:** Keeping the ball attached to the hands through dribble moves while the sim stays the source of truth. Animation has to follow sim state and never drive it, so determinism survives.
**Done when:**
- Ball-to-hand distance stays under 5 cm during held states, checked by a render-side debug assert across a 5-minute CPU game.
- A jump shot visibly leaves the floor, and the release point matches the sim's release height to within 5 cm.
- Crossover and between-the-legs moves work on both hands, with matching sim state (`dribbleHand`).

### M3. Jumping, blocks and ball-body contact
**Goal:** Players can jump (shots, rebounds, blocks), and the ball can collide with players (deflections, blocks, tips).
**Hard part:** Ball against moving capsule bodies at 60 Hz without tunnelling, plus goaltending detection.
**Done when:**
- Tests: a block at the top of the arc counts as goaltending once the ball is coming down; a ball hitting a body deflects with plausible energy loss; no tunnelling at 15 m/s.
- Rebound heights now depend on jump ability and timing, shown by a rebounding-rate test across ratings.

### M4. On-ball defense
**Goal:** A real defensive stance with slide speed, steal attempts (reach), shot contests and blocks for the human and the CPU.
**Hard part:** Balancing risk and reward. Reaching has to create both steals and fouls (after M7), and stay deterministic.
**Done when:**
- A headless test of 1,000 isolation possessions per pairing shows better defenders lowering opponent efficiency by a measurable, monotonic amount.
- Steal rate per reach attempt sits within a tuned band.

### M5. Team defense
**Goal:** Help defense, rotations, switching on screens, closeouts, a 2-3 zone, and a defensive strategy setting.
**Hard part:** Coordinating five agents with a shared plan (who helps, who recovers) and still reacting within one tick.
**Done when:**
- Unit tests on staged positions: a drive past the on-ball defender triggers exactly one helper; the helper's man gets a recovering defender within 1.5 s.
- In a zone, every defender stays inside its zone polygon unless the ball enters it.
- Opponent points per possession falls compared with the MVP AI over 2,000 headless games.

### M6. Offensive play calling
**Goal:** A data-driven play library (pick-and-roll, handoff, motion, horns, isolation, post-up) with a CPU play caller and a human play-call menu.
**Hard part:** Keeping spacing valid while plays run, and reading defense to pick an option (roll vs pop, drive vs kick).
**Done when:**
- Plays live in data files and are validated by a schema test.
- Shot location distribution over 2,000 headless games matches a target profile (rim, mid-range, three).
- Assist rate rises from near zero to a plausible band.

### M7. Rules engine: fouls, free throws and violations
**Goal:** Shooting and non-shooting fouls, and-ones, free throws (with their own meter), team fouls and the bonus, foul-outs, backcourt, 8-second, 3-second, travelling, goaltending, jump ball, teams switching ends at half time, clock stoppages, and buzzer beaters (a ball released before zero still counts).
**Hard part:** Many interacting rules with edge cases. They need a clean rule-engine structure (events in, decisions out) that stays testable.
**Done when:**
- Each rule has table-driven tests, including edge cases: a foul at the buzzer, a release at 0.1 s, a backcourt tip, a shot clock reset after a foul.
- Free-throw percentages track ratings over 10,000 simulated attempts.

### M8. Substitutions, fatigue and rotations
**Goal:** Energy that drains with effort and recovers on the bench, a CPU rotation planner, a human substitution menu, and the 8-man rosters actually used.
**Hard part:** A rotation planner that hits target minutes while reacting to fouls, fatigue and score.
**Done when:**
- Over 500 headless games, starters average within plus or minus 3 of target minutes.
- A test shows fatigue lowering speed and shooting by the documented amount.
- Five players are always on the floor (invariant test).

---

## Stage 2: Simulation depth

### M9. Headless sim, box scores and statistical validation
**Goal:** A CLI (`npm run sim -- --games 10000`) producing box scores and league averages, plus a validation suite.
**Hard part:** Getting realistic aggregate stats out of the play-by-play engine instead of faking them, and running fast enough.
**Done when:**
- 10,000 games run in under 10 minutes on a laptop.
- League averages land in target bands (example: pace 95-105 possessions per 48 minutes, FG% 45-49, 3PT% 34-38, FT% 75-80, TOV 12-15 per team).
- Box score totals always reconcile (points = 2 x FGM + TPM + FTM, team totals = player sums), checked in tests.

### M10. Replays
**Goal:** Record input logs, replay any game exactly, instant replay of the last 10 s with a free camera, and scrubbing.
**Hard part:** Exact replays need total determinism (no `Math.random`, no wall clock, stable iteration order) plus snapshots for fast seeking.
**Done when:**
- A recorded 4-quarter game replays to an identical checksum at every 60th tick.
- Seeking to any time takes under 200 ms using snapshots every N seconds.
- A test fails loudly if any sim module calls `Math.random` or `Date`.

### M11. Save/load robustness
**Goal:** A versioned save format for games in progress and seasons, with migrations, atomic writes (IndexedDB) and corruption recovery.
**Hard part:** Surviving partial writes, old versions and bad data without losing a season.
**Done when:**
- Round-trip tests: save, then load, gives an identical checksum.
- Saves from each older schema version migrate.
- A fuzz test with truncated or corrupted saves always produces a clear error or a recovery from backup, never a crash or silent bad state.

### M12. Season and franchise mode
**Goal:** Schedule generation, standings, tiebreakers, playoffs, sim-to-date, player progression and ageing, injuries, trades with an AI value model, and a draft of generated fictional prospects.
**Hard part:** A schedule generator with constraints (balanced home and away, no back-to-back-to-backs), plus a trade AI that can't be exploited.
**Done when:**
- Schedule tests: every team plays N games, half at home, and no constraint is broken.
- A full simulated season with playoffs finishes, and every standing reconciles with the game results.
- Ten simulated seasons keep the league's ratings distribution stable (no runaway inflation).
- The trade AI rejects a defined set of lopsided offers.

---

## Stage 3: Presentation

### M13. Camera system
**Goal:** Broadcast, baseline, high and player-lock cameras, an auto-director that cuts on events, and replay cameras.
**Done when:** No cut leaves the ball off screen for more than 0.5 s in a 10-minute CPU game (an automated frustum check), and cameras never clip through the stands.

### M14. Audio
**Goal:** Procedural Web Audio: ball bounce, rim, swish, sneakers, a crowd bed that reacts to the score and clock, buzzer, and whistle.
**Hard part:** Convincing sounds synthesised from noise and oscillators, with no audio files.
**Done when:** Every listed event has a sound, the crowd's intensity follows a tested function of game state, and audio costs under 1 ms per frame.

### M15. Menus and UX
**Goal:** Title screen, team select, game settings (quarter length, difficulty), pause, controls remapping, Gamepad API support, and an in-game box score.
**Done when:** A full game can be started, paused, configured and finished using only a gamepad, and settings persist between sessions.

### M16. Performance targets
**Goal:** A steady 60 fps at 1080p on mid-range integrated graphics.
**Hard part:** Draw-call and shadow budgets with 10 animated players, a crowd and transparent glass.
**Done when:**
- A built-in profiler overlay and a scripted benchmark camera path.
- Under 150 draw calls, under 4 ms main-thread time per frame, and a sim step under 0.3 ms.
- Results are recorded in `docs/perf.md` before and after.

### M17. Visual polish
**Goal:** Procedural jersey textures with names and numbers, simple faces and hairstyles, a per-team arena look, and better lighting and reflections on the floor.
**Done when:** Each team's arena looks different, and frame time stays inside the M16 budget.

---

## Stage 4: Complete game

### M18. Career mode
A created player (fictional) with progression, practice drills, and a season-long career using the M12 franchise engine.

### M19. Difficulty and accessibility
Difficulty levels driven by AI parameters, not cheating; colour-blind-safe team colours; remappable controls; a hold-to-shoot alternative to the meter.

### M20. Local multiplayer
Two players on one machine (keyboard plus gamepad, or two gamepads), on the same or opposing teams.

A 1.0 release means Stages 0-3 are done, plus M19.
