# Dead Man's Tide

- The game was called Strike Yer Colours until 0.4. `../strike-yer-colours/index.html` forwards old links here, and saves keep the old name in `KEY`: leave both.
- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the rules at sea and `js/board.js` the fight on deck (no drawing, sound or page code, 60 steps a second); both report through `events`, which `js/main.js` turns into noises, voices and messages. `js/hull.js` is the ship classes and hull shape, `js/world.js` the islands and castles, `js/waves.js` the waves: the rules and the picture share these three, so what you see is what you hit. `js/view.js` is lights, cameras and finish, `js/ship.js`, `js/island.js` and `js/people.js` the models, `js/sea.js` the sea and sky, `js/fx.js` the smoke and splinters, `js/wild.js` the Kraken, sea life, barrels, treasure and lightning, `js/kit.js` textures and materials, `js/audio.js` all sound.
- The wave sum is written twice, in `waveY` in `js/waves.js` and in the shader in `js/sea.js` (`uChop` and the giant wave `uRog` included): change both. `WEATHER` in `js/sim.js` sets each kind of weather, `lean` decides capsizing. There must always be a way to survive: bow on to the waves with little sail, the heel must fall.
- Directions: a ship's bow is +z and starboard is -x. A heading or look angle `a` points to (sin a, cos a), so turning right makes it smaller.
- Patch a material's shader with `patch()` in `js/kit.js`, never bare `onBeforeCompile`: three.js otherwise shares one compiled shader between different patches.
- Shapes in `js/ship.js` are kept in `MEMO` and shared between ships, so never change or dispose of a ship's geometry. New ships must not make the game stutter.
- Things on layer 1 (people, bushes, smoke, sea) are left out of the water's reflection to save time.
- Lines: edit `tools/script.txt`, then run `tools/make-voices.py` with the events that changed. New lines go at the end of their event and speaker, because files are numbered by order. An event only plays if `js/main.js` asks for it.
- After changing a rule run `node test/play.mjs` (bots). After changing the page, a model or a shader run `node test/page.mjs` (keys, touch and controller; a shader mistake only shows as a page error), and look at `node test/shots.mjs <folder>`. Drawing is done in software there, so it is very slow; that says nothing about real speed.
- `img/wallyman.png` is a cut-out of a photo the owner supplied, with a drawn hat, printed on the sails and flags of the `wally` crew. Keep the rest of the photo out of the repository.
- It must stay playable with keys, controllers and touch. Keep the language clean and the fights bloodless. Names, places and people are made up.
