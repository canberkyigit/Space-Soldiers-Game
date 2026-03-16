# Space Soldiers Game

A fast-paced space shooter built with pure HTML5 Canvas and vanilla JavaScript. No frameworks, no dependencies — just open and play.

## Play

Open `index.html` in any modern browser and click **Play**.

## Controls

| Key | Action |
|---|---|
| `W` / `↑` | Move up |
| `S` / `↓` | Move down |
| `A` / `←` | Move left |
| `D` / `→` | Move right |
| Shooting is **automatic** | — |

## Features

- **7 Weapons** — Single Shot, Double Shot, Triple Spread, Rapid Fire, Fan Shot, Plasma, Missile
- **Weapon Power-ups** — Collect drops to switch weapons. Collect the same weapon again to level it up (max Lv3)
- **Ship Tier System** — Earn kills to rank up: Rookie → Hunter → Warrior → Commander → Elite → Legendary. Each tier boosts damage and fire rate
- **Boss Fights** — A boss spawns every 10 levels with unique attack patterns and a rage phase below 30% HP
- **5 Enemy Types** — Standard, Hexagon, Zigzag (wave 5+), Tank (wave 10+), Shooter (wave 15+)
- **Dynamic Difficulty** — Enemy count, speed, and HP scale with each wave
- **8 Visual Themes** — Background changes randomly each level (Deep Space, Red Nebula, Green Aurora, Purple Galaxy, Golden Nebula, Frozen Space, Pink Cosmos, Orange Giant)
- **Retro Sound Effects** — Procedurally generated via Web Audio API, no audio files needed
- **Particle & Screen Shake Effects**

## Tech Stack

| | |
|---|---|
| Rendering | HTML5 Canvas 2D |
| Language | Vanilla JavaScript |
| Audio | Web Audio API |
| Styling | CSS3 |

## Project Structure

```
├── index.html   # Entry point
├── style.css    # UI and HUD styling
└── game.js      # All game logic (~700 lines)
```

## Screenshots

> Open `index.html` locally to see the game in action.

## License

MIT
