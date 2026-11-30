# EMBER CLASH — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Freshaaaa/ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Freshaaaa/ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** — Sir Kael (the Ember Knight, crimson) versus Sir Nyx (the Storm Knight, blue) in a torch-lit castle arena. Two knights on one screen, health bars with big numbers, a 99-second timer, best-of-3 rounds, and a round that ends with a named winner.

## The duel

- **Slash** — 6 dmg, 92px reach, 5-frame startup. A quick sword cut.
- **Heavy slash** — 10 dmg, 128px reach, 9-frame startup. A wide overhead arc.
- **Sword wave** — 14 dmg, 640px/s crescent of energy, costs 50 meter. Meter builds on every hit you land or take.
- **Shield** — cuts any hit to 1 damage and stops knockback. Hold it, don't mash it.
- **Jump** — cross up, dodge a sword wave, or escape the corner.
- **Hit-stop, sparks, knockback** — every clean hit freezes both knights for 0.07s so it lands on screen.

## Controls

| | Move | Jump | Block | Slash | Heavy | Wave |
|---|---|---|---|---|---|---|
| **P1 — KAEL** | A / D | W | S | F | G | H |
| **P2 — NYX** | ← / → | ↑ | ↓ | K | L | ; |

Space or click to start / rematch. P or Esc to pause.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No network, no assets, no build step: `game/` is plain static files (HTML + ES modules) that run offline in desktop Chrome. `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.

## Screenshots

1. `1-start.jpg` — title screen, both knights facing off.
2. `2-play.jpg` — mid-duel: Kael's heavy slash connects while Nyx raises his shield.
3. `3-heavy.jpg` — Kael's heavy slash overhead, Nyx blocking with his shield.
4. `4-end.jpg` — KO: Nyx down, Kael takes the round.

Built for [make.fun](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) — "Make the best two-player fighting game", $100, top 50 share the prize.
