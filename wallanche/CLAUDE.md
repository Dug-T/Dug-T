# Wallanche

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`; a new voice clip to the list in `sw.js`.
- `js/sim.js` is the rules (no drawing, sound or page code; 30 ticks a second, no randomness), `js/levels.js` the levels, `js/art.js` every picture, `js/audio.js` tunes, noises and Wally's lines, `js/main.js` the page, camera, controls and menus.
- The rules tell the page what happened through `sim.ev`; `events()` in `js/main.js` turns that into pictures and noise. Anything that removes ground goes through `sim.cut`, so the picture and the rules stay the same.
- Every level needs a winning set of orders in `test/solve.mjs` that earns three pairs of specs. After changing a level or a rule run `node test/solve.mjs`, and `node test/play.mjs` (with `--touch` too), which gives the same orders by clicking in the real page. `node test/trace.mjs 10 0` shows where one Wally goes.
- Levels have an `id`, which saves and `SOLVE` go by; `ORDER` in `js/levels.js` puts them into ranks. Move levels about freely, but never reuse or change an id. `l` and `r` ground can only be dug towards that side (Heidbutt and Pickaxe; Spade and Vindaloo ignore it).
- Sound: tune, noises and voice each have their own road to a limiter that should hardly ever work. Keep noises short, with a sharp start, and give a new one its own pitch.
- Numbers worth knowing when making levels: a fall of more than 84 kills, and falling down a dug hole counts from the top; he steps up 7; a Brickie goes 70 across and 28 up; a Pickaxe goes 2 across for 1 down; the shop is 50 high.
- It must stay playable with mouse and keys, touch, and controller. Anyone can play it, so keep the language clean.
- No game names, art, music or level layouts from other people's games.
- Voice clips are made by `tools/clear-voice.py` from the author's recordings in `wallyhood/voice/raw/wally/` (never treat a clip in `voice/` twice). A new line needs a recording from the author: tell them the exact words.
