# Oddments

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the rules (no drawing, sound or page code, 60 steps a second), `js/format.js` what a level may contain, `js/levels.js` the levels, `js/view.js` the 3D picture, `js/models.js` every model and texture, `js/rooms.js` the rooms behind, `js/fx.js` the lens effects (the game must look right without them, as weak devices skip them), `js/editor.js` the level maker, `js/pad.js` controllers, `js/live.js` weather and other moving scenery, `js/audio.js` the noises, `js/store.js` what is saved, `js/main.js` the page and controls. The rules tell the page what happened through `sim.events`.
- The physics is flat (Box2D): depth is three lanes, held as bits (1 back, 2 middle, 4 front). Two things touch if they share a lane.
- A level from a link is a stranger's: everything goes through `cleanItem`/`cleanLevel`. A new kind of item or setting must be added there or it is thrown away. Escape names before showing them.
- Links already sent out must keep working, so never change what an existing item setting means.
- After changing a rule or a level run `node test/play.mjs` (a bot finishes every level with ordinary button presses) and `node test/rules.mjs`. If a level changes, change the bot's route with it.
- After changing the page run `node test/page.mjs` with `desk` or `touch` and each of `play`, `lives` and `make`; add a folder to get pictures. Three at a time is plenty: the drawing is done in software. They run without the lens effects unless `FULL=1` is set, so set it for one part after touching `js/fx.js`. After changing the controls or menus run `node test/pads.mjs desk` and `phone` as well.
- Peg, the marbles and the household junk are ours. Keep names, characters and looks clear of LittleBigPlanet's.
- It must stay playable with keys, controllers and touch. Keep the language clean.
- Three lives each per level, by request. Trying a level in the level maker has no limit.
- Room scenery is merged into a few big meshes (`merge` in `js/rooms.js`), so it cannot move. Anything that moves belongs in `js/view.js`.
- Controllers are read once a frame in `js/pad.js` (`pads.poll`), and nothing else may call `getGamepads`. Every new menu must work with a controller: buttons in `#screen`, one with class `go`, and the way out called `#back`. Phones with controllers count, so test that.
- Shiny materials write how shiny they are into the picture's alpha (`mirror` in `js/models.js`); `js/fx.js` draws reflections from it.
