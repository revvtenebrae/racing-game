# Tanjung Senja Grand Prix

An original top-down racing game for the make.fun "Make the best racing game"
bounty (best-racing-game-20261202-2000).

Race 5 laps around a coastal cliff circuit in Indonesia — sea on one side,
grandstand on the start straight — against 3 AI rivals, each with its own
top speed, acceleration and braking. Brake early for the hairpin, carry speed
through the S-bend, and mind the finish line: a lap only counts when every
checkpoint is crossed in order.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://127.0.0.1:8080). No network request, no build step.

- **Arrows / WASD** — steer, accelerate, brake
- **Space** — handbrake (drift)
- **Click** — choose a car, start the race
- **P** — pause, **R** — restart

The HUD shows the lap counter (LAP n / 5), position (P1–P4), a big speed
readout in km/h, race/best/last lap times, a live track minimap and the
standings tower. The checkered finish line sits on the start straight.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning, circuit points, cars, palette
- `game/src/track.js` — the circuit loop, checkpoints, off-track checks
- `game/src/car.js` — car physics and rival AI
- `game/src/race.js` — laps, positions, timers, countdown
- `game/src/render.js` — coast, circuit, cars, HUD, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — the hand-in program (copies game/ + screenshots/, writes dossier.json)

## License

MIT — see LICENSE.
