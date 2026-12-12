[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ayoobekerja8-sys/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ayoobekerja8-sys/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# NEON CIRCUIT

A synthwave maze runner for the make.fun "best maze game" bounty.

## How to Play

**Objective:** Navigate through five increasingly complex neon sectors to reach the glowing lime exit portal.

**Controls:**
- **WASD / Arrow Keys** — Move (hold to repeat, tap for single step)
- **Shift / Space** — Dash (burst 3 cells, limited charges, recharges on pickups)
- **P / Escape** — Pause
- **R** — Restart current sector
- **M** — Mute audio
- **Mouse click** — Click a neighboring cell to move there
- **Click-drag** — Drag direction to move

**Mechanics:**
- **Sector 1** — Pure maze, no obstacles
- **Sector 2** — Locked door + key placed off the main path
- **Sector 3** — Energy drains per step, energy pickups, 1 locked door
- **Sector 4** — One-way gates + teleport pads + energy + 1 locked door
- **Sector 5** — Two locks, two keys, pads, gates, tighter energy

**Scoring:**
- New cell explored: +8
- Key collected: +150
- Energy pickup: +120
- Door unlocked: +100
- Bump (wrong turn): -12 score + energy penalty
- Score decays over time while running
- Level complete bonus: time bonus + step efficiency + pickups
- Star rating (1–3) based on time vs par, step efficiency, energy remaining

**Winning:** Complete all 5 sectors. Final screen shows total time, steps, score, and star rating.

## Technical Details

- Vanilla JavaScript (ES modules), no build step, no external libraries
- HTML5 Canvas rendering with neon glow effects
- WebAudio synth for all sound effects (procedural, no audio files)
- Deterministic maze generation (seeded PRNG)
- Procedural content: doors, keys, gates, pads, pickups placed by design rules
- Self-validating maze generation (retries until stage-by-stage reachability passes)
- 1280×720 canvas, runs in any modern desktop browser

## Screenshots

| Start | Play | End |
|-------|------|-----|
| ![Start](screenshots/1-start.jpg) | ![Play](screenshots/2-play.jpg) | ![End](screenshots/3-end.jpg) |

## Development

```bash
# Serve locally
node serve.ts

# Package for submission
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT License — see [LICENSE](LICENSE)
