# Black Sky Brigade

- Every update bumps `VERSION` in `js/version.js` by 0.1, adds to `CHANGES` there and to Version history in `README.md`. The version stamps every file, so without a bump players keep the old one.
- A new file in `js/` must be added to the `files` list in `index.html` (the service worker reads it from there too).
- An original game: never use names, creatures, art or text from another tactics game.
- The rules (`data.js`, `maps.js`, `tactics.js`, `campaign.js`) know nothing about the screen and run in Node. They change the state at once and return a list of events, which `battle.js` acts out (`on_<event>`). Keep it that way: the state is what is saved.
- Everything is made in code: no downloads at run time. Three.js is in `lib/`.
- Soldiers and creatures are one skinned mesh each (`models.js`). Bones are numbered in the order they are made: hips, chest, head, left thigh and shin, right thigh and shin, feet, then arms.
- All materials come from `mats()` in `fx.js`, which patches in the fog of war, lamplight, cut-away roofs, rain and snow. The map is welded by material; `World.smash` collapses the parts of a broken cell.
- Speed on phones: the scene is drawn once into one buffer (`post.js`); don't add full-size passes, `discard` or CSS `backdrop-filter`. Only open houses use the `...Cut` materials, because throwing pixels away is slow. Sky light is a formula (`setEnv`), not an environment map. Welded meshes are split by house and patch (`pieces`) so what is off the screen is skipped. Shadow maps update every second frame on High. Measure with the `bench` and `parts` scenes, before and after.
- Fallen ships are buildings with `style: 'ship'` (`Map_.ship` in `maps.js`, `buildShip` in `world.js`), in the three sizes of `SHIPS`; the lid lifts like a roof. A new creature needs its numbers in `data.js`, a class in `models.js` (`makeActor`), a frame in `alienPic` and a colour in `GORE`.
- Aircraft are `PLANES` and tracked robots `ROVERS` in `data.js`. `makeMap` lays the landing pad out for the aircraft (`map.plane`, missing in old saves). Use `robot(u)` in `tactics.js` for units that feel no fear and don't bleed.
- The base's menus close in two steps (`Base.shut`: 0 a room, 1 only the lists, 2 nothing but the island).
- iPhone shaders: never `pow()` a negative number, never `smoothstep(a, b)` with a >= b.
- Controllers are read only in `input.js`. Code uses Xbox names; show buttons with `glyph('A')` (also `LB`, `View`, `Menu`), which gives the PS5 names on a PS5 controller. Every screen must work by touch, controller, and keyboard and mouse. Menus are found through `.layer`, `data-back`, `data-first` and `data-key`.
- Sound can start only from a tap, click or key press.
- Checks: `node test/sim.mjs 5 normal 100` (a robot plays whole campaigns, for balance), and `node test/shot.mjs <folder> <scene> [width] [height]` (needs Playwright; scenes are in `test/scenes.mjs`: title, base, first, combat, biomes, modes, play, phone, pads, resume, shut, inside, ships, places, newmurk, newguns, pics, pinch, bench2, kit, max, wet, dry, wetrig, wetspire, maxship, maxback, tricks, newguns2, pics2, air, landing (Max needs a window at least 1000 wide), icons, share, cost). `window.BSB` holds the running game.
