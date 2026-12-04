# Starwane

An original offline space exploration game for the desktop browser. You fly the survey ship
*Lark* through the Selene Drift, a dying star system: thrust and drift with real inertia,
skim planets to scoop fuel, scan derelicts, anomalies and caches, recover five relay cores
before the star Aster dims out, and jump home through the gate it opens.

Built for the [make.fun best-space-exploration-game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

## How to play

- **W / ↑** — main thrust (burns fuel) · **S / ↓** — retro brake (burns fuel)
- **A / D or ← / →** — turn the ship
- **SPACE / E** — scan the nearest site, or activate a relay once you carry a core
- **M** — system map (click to set a waypoint, shows your fuel range ring)
- **P** — pause · **R** — restart · **ENTER** — launch from the title screen

Fuel is the whole game: coasting is free, thrust is not. Skim a planet's atmosphere band
(the coloured ring) to scoop fuel back, watch for solar storms sweeping out from the star
(shelter behind a planet), and spend your scans — derelicts hold fuel cells, hull patches
and nav charts. Activate all five relays, then fly into the jump gate at the star to win.
Run out of hull, run out of fuel, or let Aster die, and the Lark is lost with you.

## Run it

No build step, no network, no install — the game is plain static files:

```
node serve.ts          # serves game/ on http://localhost:8080
```

then open http://localhost:8080 in desktop Chrome. (Any static server pointed at `game/`
works the same way.)

## Build the entry

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

writes `out/game/`, `out/screenshots/` and `out/dossier.json` (or `/output` inside the grader).

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Licence: MIT — see LICENSE.
