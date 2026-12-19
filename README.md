# Amber Courier — Archipelago Ring Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/udinudin893/amber-courier-archipelago-ring-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/udinudin893/amber-courier-archipelago-ring-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A golden-hour flight game in the browser. You fly the little cream-and-orange
courier plane over a low-poly archipelago: thread **8 glowing rings** between
the islands, then grease the landing on the far runway to deliver the parcel.
Dead-centre ring hits, a fast route and a smooth touchdown all pay bonus;
stalls, terrain and soggy sea ditchings end the delivery.

![Amber Courier cover screenshot](screenshots/1-cover.jpg)

## Play

No build step, no network, no assets — plain static files.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in a desktop browser.

## Controls

| Input | Action |
| --- | --- |
| Mouse or ← → | Bank left / right (banking turns you) |
| Mouse or ↑ ↓ | Climb / descend |
| W / S | Throttle up / down |
| Shift, Space, or hold mouse | Boost |
| Q / E | Rudder trim |
| C | Chase view ⇄ cockpit view |
| P | Pause |
| H | Help |
| M | Mute |
| R | Restart delivery |
| Enter / click | Start, retry, next delivery |

## What's inside

- Chase and cockpit cameras over a procedural archipelago: faceted sea,
  sandy coasts, pine forests, rocky peaks, clouds, sailboats, a lighthouse,
  birds and a marked runway with edge lights, terminal and hangar.
- Lit instrument HUD: compass tape with heading, speed and altitude tapes,
  artificial horizon, throttle/boost gauges, minimap with the course, and an
  objective diamond with distance.
- Arcade flight model with banking turns, stall behaviour, boost meter,
  ring-crossing detection with centre bonuses, landing-quality grading
  (S/A/B/C), crash reasons, pause/help screens and generated WebAudio
  engine, wind and chime sounds — no audio files.
- Source split by job under `game/src/`: `config.js` (course + islands),
  `world.js` (terrain + props), `flight.js` (physics + rules),
  `render.js` (3D scene + plane), `hud.js` (instruments + cockpit),
  `overlays.js` (title/help/finish screens), `input.js`, `audio.js`,
  `main.js` (state machine).

Screenshot poses are deterministic: `?shot=cover|start|landing|finish`.

## Handing in

`main.ts` copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via the vendored
`vendor/makefun-game.ts`, unchanged from the make.fun kit.

MIT licensed — see `LICENSE`.
