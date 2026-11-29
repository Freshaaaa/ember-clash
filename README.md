# EMBER CLASH — Two-Player Fighting Game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** — Kai (the Ember Fist, crimson) versus Nova (the Storm Blade, blue) in a torch-lit night arena. Two fighters on one screen, health bars with big numbers, a 99-second timer, best-of-3 rounds, and a round that ends with a named winner.

## The fight

- **Punch** — 6 dmg, 92px reach, 5-frame startup. Fast, safe, builds meter.
- **Kick** — 10 dmg, 128px reach, 9-frame startup. The spacing tool.
- **Fireball special** — 14 dmg, 640px/s projectile, costs 50 meter. Meter builds on every hit you land or take.
- **Block** — cuts any hit to 1 damage and stops knockback. Hold it, don't mash it.
- **Jump** — cross up, dodge a fireball, or escape the corner.
- **Hit-stop, sparks, knockback** — every clean hit freezes both fighters for 0.07s so it lands on screen.

## Controls

| | Move | Jump | Block | Punch | Kick | Fireball |
|---|---|---|---|---|---|---|
| **P1 — KAI** | A / D | W | S | F | G | H |
| **P2 — NOVA** | ← / → | ↑ | ↓ | K | L | ; |

Space or click to start / rematch. P or Esc to pause.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No network, no assets, no build step: `game/` is plain static files (HTML + ES modules) that run offline in desktop Chrome. `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.

## Screenshots

1. `1-start.jpg` — title screen, both fighters facing off.
2. `2-play.jpg` — mid-fight: Kai's kick connects while Nova blocks.
3. `3-special.jpg` — Kai's fireball crosses the arena as Nova jumps.
4. `4-end.jpg` — KO: Nova down, Kai takes the round.

Built for [make.fun](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) — "Make the best two-player fighting game", $100, top 50 share the prize.
