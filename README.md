# Void Runner

A complete, original space exploration game that plays offline in a desktop browser from its own static files. Explore the Prospera star system, scan planets for resources and discoveries, manage fuel and hull integrity, and complete your survey mission before time runs out.

## Gameplay

- **Explore**: Navigate your survey ship (RV-7 Void Runner) through a procedurally generated star system with 5-8 unique planets
- **Scan**: Approach planets within sensor range and scan them to reveal their type, resources, hazards, and scientific discoveries
- **Manage Resources**: Balance fuel consumption (thrust, boost, scanning) and hull integrity (stellar corona, toxic atmospheres)
- **Return to Base**: Dock at the central station to refuel and repair — but don't stray too far!
- **Win Condition**: Survey at least 85% of planets and return to base
- **Lose Conditions**: Hull breach, fuel exhaustion, or mission timeout

## Controls

| Key | Action |
|-----|--------|
| `W` / `↑` | Thrust forward |
| `S` / `↓` | Reverse thrust |
| `A` / `←` | Turn left |
| `D` / `→` | Turn right |
| `Shift` | Boost (consumes extra fuel) |
| `Space` | Scan nearest planet in range |
| `P` / `Esc` | Pause |
| `Enter` / `E` | Confirm / Continue |

## Screenshots

The game includes three key screenshots showing the complete experience:

1. **Title/Briefing Screen** — Mission objectives, controls, and lore
2. **Mid-Exploration** — Ship in flight with planets, mini-map, HUD, and mission log
3. **Discovery Moment** — Scan complete with planetary findings and science value

## Building & Running

```bash
# Serve locally (requires Node.js 22+)
node serve.ts

# Open http://localhost:8080 in Chrome

# Build dossier for submission
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Technical Details

- **Zero dependencies** — Pure vanilla JavaScript (ES modules), HTML5 Canvas, CSS
- **Self-contained** — All assets generated procedurally at runtime; no external images, fonts, or network requests
- **Deterministic** — Seeded RNG ensures reproducible planet generation per session
- **Offline-capable** — Runs from `file://` or any static HTTP server
- **Dossier-ready** — `main.ts` produces the exact `dossier.json` format required by the make.fun competition

## License

MIT — see [LICENSE](LICENSE).

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Apihpih96/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)