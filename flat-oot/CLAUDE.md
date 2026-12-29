# Flat Oot

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`.
- `js/stages.js` makes each stage from a seed: the road, the land, everything beside it and the pace notes. `js/sim.js` is the rules (no drawing, sound or page code, 120 steps a second) and the robot driver; it reports through `events`, which `ON` in `js/main.js` turns into noises, voices and messages. `js/view.js` is lights, cameras, dust and finish, `js/land.js` the scenery, `js/car.js` the cars, `js/kit.js` textures and model helpers, `js/audio.js` all sound.
- The rules and the picture share `ground()`, `terrain()` and `shape()` in `js/stages.js`, so what you see is what you drive on. The land's triangles in `js/land.js` must be split the same way as in `terrain()`.
- Nothing in `js/stages.js` may use `Math.random`: the stage of the day has to be the same for everybody. Changing how stages are made changes every road, so saved ghosts no longer fit: give the stages new `id`s if you do.
- A heading `a` points to (sin a, cos a), so turning left makes it bigger. A distance to the side `l` is positive on the left.
- Rivals' times come from the robot's time on the stage (`robotTime`), so they follow any change to how the cars drive.
- Pace notes are single recordings strung together (events starting with `_` in `tools/script.txt`). Edit the script, then run `tools/make-voices.py`. New lines go at the end of their event and speaker, because files are numbered by order.
- After changing a stage or a rule run `node test/roads.mjs` and `node test/drive.mjs`. After changing the page, a model or a shader run `node test/page.mjs` with `desk`, `rally`, `touch` and `pad` (two at a time), and look at `node test/shots.mjs <folder> <stage> <car>`. Drawing is done in software there, so it is very slow; that says nothing about real speed.
- When a device struggles, `view.easier()` drops the finish first, then pixels.
- It must stay playable with keys, controllers and touch. Keep the language clean. Cars, sponsors, places and people are made up. Sheep always get up again, and nobody can hit a spectator.
