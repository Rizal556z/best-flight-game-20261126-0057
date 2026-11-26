# Merpati Sky Run

[![MIT License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/Rizal556z/best-flight-game-20261126-0057/rank.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/Rizal556z/best-flight-game-20261126-0057/reward.svg)](https://make.fun/competitions/best-flight-game-20261126-0057)

A complete, original flight game that plays offline in a desktop browser.
You fly the propeller plane **Merpati-7** over a tropical archipelago —
green islands, a volcano, blue sea and a home runway — through glowing
gold rings, minding fuel, throttle and turn discipline, then bring her home.

## How to play

Serve `game/` and open it in desktop Chrome (no build step, no network):

```
node serve.ts
# open http://localhost:8080
```

| Control | What it does |
| --- | --- |
| `↑` / `↓` | Pitch — climb / descend |
| `←` / `→` | Bank — turn |
| `W` / `S` | Throttle up / down (`Shift` full power, `Ctrl` idle) |
| Mouse | Steers — where the pointer sits is where the stick sits |
| `Enter` / `Space` / click | Start, confirm |
| `1` / `2` / `3` | Pick a mission on the title screen |
| `P` | Pause · `M` sound on/off · `R` restart the sortie |

Fly through the gold rings in order — the centre third pays a **perfect
bonus**. Land on the runway to refuel mid-sortie. Run out of fuel, hit the
sea or the hillside, and the sortie is over.

## Missions

1. **Ring Run** — ten rings around Merpati Island. Clean flying, no hurry.
2. **Island Hop** — twelve rings across the whole chain, then land on the
   runway to finish the sortie.
3. **Storm Run** — fourteen rings, a stiff crosswind, and a 4-minute clock;
   seconds left on the clock pay a time bonus.

## Features

- Chase camera over a seeded procedural archipelago: islands, beaches,
  jungle, a snow-capped volcano, drifting clouds, afternoon sun and sea haze.
- A built aircraft in the frame — teal Merpati-7 with a spinning prop,
  navigation lights and a glass canopy — over recognisable terrain.
- A lit cockpit HUD: altitude (ft), airspeed (kt), heading with a compass
  tape, artificial horizon, fuel and throttle gauges, ring counter, score,
  next-ring bearing and distance, and a stall warning.
- A real flight model: throttle sets speed, pitch trades speed for height,
  bank turns the nose, and a slow wing stalls and sinks.
- Fuel that burns with the throttle, runway refuels, landings that read as
  landings and crashes that read as crashes.
- Procedural WebAudio sound: an engine drone that follows the throttle,
  wind that follows the speed, ring chimes, a landing thud and a crash.
- Three complete sorties with different goals, scoring and a saved best.
- Deterministic screenshot scenes (`?shot=start|play|end&seed=N`) staged by
  an autopilot flying the real rules, so the screenshots are true renders.

## Layout

- `game/index.html` — the page, HUD and screens
- `game/src/config.js` — tuning numbers and missions
- `game/src/random.js` — seeded random generator
- `game/src/terrain.js` — islands, sea, runway, clouds, sun
- `game/src/aircraft.js` — the Merpati-7 model
- `game/src/physics.js` — the flight model
- `game/src/rings.js` — ring courses and pass detection
- `game/src/world.js` — screens, missions, fuel, scoring, crashes, landings
- `game/src/render.js` — three.js scene and chase camera
- `game/src/hud.js` — cockpit instruments and overlays
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — screenshot staging with an autopilot
- `game/src/main.js` — boot and the game loop
- `game/vendor/three.module.min.js` — three.js r170, vendored (MIT)
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`

## Entry

Built for the make.fun competition
[best-flight-game-20261126-0057](https://make.fun/competitions/best-flight-game-20261126-0057).
