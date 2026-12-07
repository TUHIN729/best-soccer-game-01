# Ember Cup — Lantern Night Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/TUHIN729/best-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/TUHIN729/best-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 5-v-5 soccer game played under lanterns and floodlights, built for
the make.fun best-soccer-game bounty. No build step, no network: open
`game/index.html` in desktop Chrome and play.

## The game

**Ember Foxes vs Harbor Herons** — a full match on a marked, floodlit pitch:
two goals with nets and posts, two teams of five (keeper, defenders, midfielder,
forward), a ball that dribbles, rises on chip shots and bounces off the posts,
a live scoreboard and a 90-minute match clock, half time, and a full-time
result screen with shots, passes and possession.

- **Move** — WASD or arrow keys
- **Sprint** — Shift, draining stamina (tired legs shoot weaker and run slower)
- **Shoot** — Space, aimed with the mouse; some shots chip and rise
- **Pass** — X, or click toward the teammate you want
- **Switch player** — Tab (auto-switches to the Fox nearest the ball)
- **Kick off / restart** — Enter, or R after full time · **Pause** — P · **Mute** — M

The other nine players think: the nearest Fox presses the carrier, teammates
make supporting runs, Herons shape attacks and shoot inside range, and both
keepers shade the line and rush out on loose balls. Score and the crowd
jumps, the cheer swells, confetti falls over the goal — all sounds are
synthesized live with WebAudio, so the game ships no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html`.

## Files

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — tuning, teams, pitch geometry
- `game/src/input.js` — keyboard and mouse state
- `game/src/audio.js` — synthesized whistle, kick and crowd (WebAudio)
- `game/src/physics.js` — ball and player movement, tackles, shots, goals
- `game/src/ai.js` — pressing, marking, supporting runs, keeper play
- `game/src/match.js` — phases, clock, score, kickoffs, half/full time
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard, banners
- `game/src/main.js` — game loop and wiring
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`

## License

MIT — see `LICENSE`.
