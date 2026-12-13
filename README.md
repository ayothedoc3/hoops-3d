# Hoops 3D

An early-stage 3D basketball game in TypeScript and Three.js, set in a made-up league
(the **Pan-Atlantic Basketball League**, PABL) with fictional teams and players.

This is an MVP base, not a finished game. The court, hoops, ball physics, movement,
shooting, passing, scoring and clocks work. AI and presentation are placeholders. The
staged plan from here to a complete game is in [ROADMAP.md](ROADMAP.md).

![screenshot](docs/screenshot.png)

## Run it

~~~bash
npm install
npm run dev        # open the printed URL
npm test           # vitest unit tests for the sim core
npm run build      # type-check + production build
~~~

Everything runs offline after `npm install`. There are no image, model or font assets:
the court, crowd, players and ball are all generated in code.

URL options: `?home=lag&away=vil` (teams: lag, vil, hbc, srp), `?seed=42`, `?cpu=1` (CPU vs CPU).

## Controls

| Key | Action |
| --- | --- |
| W A S D / arrows | Move |
| Shift | Sprint |
| Space or J (hold, release) | Shoot. Release when the meter hits the white mark |
| K or E | Pass (aim with the movement keys) |
| Q | Switch to the defender nearest the ball |

## Architecture

~~~
src/
  sim/        deterministic game core: no Three.js, no DOM
    types.ts      state, events, input
    constants.ts  court and hoop dimensions (metres)
    rng.ts        seeded RNG (mulberry32), state lives in GameState
    physics.ts    ball flight, floor/backboard/rim collisions, shot and pass solvers
    rules.ts      2s/3s, out of bounds, game clock, shot clock, periods
    shooting.ts   placeholder shot-timing and error model
    ai.ts         placeholder rule-based behaviour (spacing, man-to-man, simple ball handler)
    sim.ts        stepGame(state, input): one fixed 1/60 s step
    headless.ts   simulateGame(): full CPU vs CPU game with no rendering
  data/league.ts  fictional league, 4 teams x 8 players with ratings
  render/         Three.js arena, procedural player figures, camera, HTML HUD
  input.ts        keyboard -> InputFrame
  main.ts         fixed-timestep loop that drives the sim and renders it
tests/            vitest tests for physics, rules, rng and the sim
~~~

The rendering layer only reads `GameState`. Given the same seed and the same inputs, the sim
produces the same states bit for bit (there's a checksum test for this). That's the hook for
replays, headless season simulation and stat validation later.

## License

MIT, see [LICENSE](LICENSE). Three.js is MIT.
