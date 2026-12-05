# Voidfarer: Star System Survey

A complete, original space exploration game that runs offline in a desktop browser from static files. Navigate your survey ship through a procedurally generated star system, scan planets, manage fuel and hull integrity, discover resources and xenoartifacts, and complete your mission before running dry.

## How to Play

**Objective:** Survey at least 5 planets, accumulate 400+ resource value, and discover both Life Signs and Xenoartifacts to complete the mission.

**Controls:**
- `↑` / `W` — Thrust forward
- `↓` / `S` — Reverse thrust
- `←` / `A` — Turn left
- `→` / `D` — Turn right
- `SPACE` / `E` — Scan nearest planet (consumes fuel, has cooldown)
- `F` / `Enter` — Dock with nearby planet (refuels & repairs)
- `ESC` / `P` — Pause

**Gameplay:**
- **Fuel Management:** Thrusting consumes fuel. Idle consumption is minimal. Dock at planets to refuel.
- **Scanning:** Approach a planet within range (shown on minimap), press Scan. Each scan reveals more resources.
- **Discoveries:** Planets hold Water Ice, Minerals, Volatiles, Energy Signatures, Biosignatures, and Xenoartifacts.
- **Hull Integrity:** Currently cosmetic — future expansion could add hazards.
- **Minimap:** Bottom-right shows system layout. Green = surveyed, Blue = scanned, Gray = unknown. Cyan dot = your ship.

**Win Condition:** Survey ≥5 planets, total value ≥400, find Life Signs AND Xenoartifacts.

**Lose Condition:** Run out of fuel while stranded (not moving, not docked) or hull breach.

## Build & Run

```bash
# Serve locally (requires Node.js 22+)
node serve.ts
# Open http://localhost:8080 in Chrome
```

## Generate Dossier (for submission)

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
# Output written to out/game/, out/screenshots/, out/dossier.json
```

## Project Structure

```
├── game/                    # Playable game (static files)
│   ├── index.html          # Entry point
│   └── src/
│       ├── main.js         # Game loop & initialization
│       ├── config.js       # All tunable constants
│       ├── random.js       # Seeded RNG (Mulberry32)
│       ├── input.js        # Keyboard/mouse handling
│       ├── starfield.js    # Parallax stars, nebulae, particles
│       ├── planets.js      # Planet generation, scanning, resources
│       ├── ship.js         # Ship physics, rendering, systems
│       └── ui.js           # HUD, log, menus, overlays
├── screenshots/            # 3-4 PNG/JPEG renders (cover first)
├── vendor/
│   └── makefun-game.ts     # Kit library (unchanged)
├── main.ts                 # Entry program (copies game/ + screenshots/ → /output/dossier.json)
├── serve.ts                # Local dev server
├── LICENSE                 # MIT License
└── .makefun/owner.json     # Wallet claim file
```

## Design Notes

- **Original IP:** All names, art, and mechanics are original (Voidfarer, planetary classes, resource types).
- **No Libraries:** Pure vanilla ES modules, Canvas 2D API — zero dependencies, zero build step.
- **Deterministic Generation:** Seeded RNG ensures reproducible systems; new seed on each restart.
- **Clean Architecture:** Each module has a single responsibility (config, RNG, input, starfield, planets, ship, UI, main).
- **Dossier-Friendly:** Source files named for their purpose; declarations visible in judge outline.

## Screenshots

1. `01-title.png` — Title screen with mission briefing
2. `02-gameplay.png` — Mid-exploration: ship navigating between planets, minimap visible
3. `03-discovery.png` — Scan complete moment showing discovered resources
4. `04-victory.png` — Mission complete screen with final stats

## License

MIT — see [LICENSE](LICENSE).

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)