# Wally: Nae Plan (folder `wallyhood`, its old name)

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- 18+ for language, drink, gambling and humour only. No nudity or sexual content: Wally is based on a photo of a real person. Every character is an adult, with an age in `FOLK`. Keep the age gate (`gate` in `js/main.js`) ahead of everything else, and never store the date of birth.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the life (no drawing or page code; it talks through `U`), `js/data.js` the words and numbers, `js/items.js` the furniture and what it does, `js/house.js` the lot, light and path finding, `js/wally.js` the bodies (with a `look` for neighbours) and their `act` poses, `js/main.js` the page, camera and controls.
- Speech is `js/voice.js` (the browser's own voices; one speaker at a time; never gibberish). Lines go through `agent.say(text, rank)`: 0 chatter, 1 conversation, 2 at once. Lines live in `js/data.js`. Real voices can't be heard in the test browser; `play.mjs talk` uses pretend ones.
- The neighbours can be recorded as well (`record.html?who=tam`; `folkLines` in `js/lines.js` lists what each can say). Put any new one-off line of theirs in `ONCE` in `js/data.js`, not in the code, and add it there. Their takes are kept as `who.key`, Wally's as `key`.
- Recorded lines: `record.html` + `js/record.js` keep the player's takes in IndexedDB (`js/takes.js`) and save them as `wally-voice.json`. To ship such a file for everybody: `python3 -I tools/build-voice.py wally-voice.json`, which adds clips to `voice/wally/` and `voice/lines.json`. It prints any line it leaves out. Keys come from the exact words (`keyOf`), so changing a line drops its recording.
- The game's name may change: `NAME` in `js/version.js`, plus the places listed there. Keep the `wallyhood-` save keys whatever the name.
- Friendship changes go through `sim.like(who, f, l, why)`, which feeds the graph (`rel[who].h`).
- `js/weather.js` is sky, rain, wind and cars; `js/mirror.js` the floor reflections (ultra and max only).
- `js/life.js` holds traits, moodlets (`buff`), wishes (`event(name)` grants them), rewards, parties, burglars and the veg patch, mixed into `Sim`; `js/dog.js` is the dog; wallpapers and floors are lists in `js/house.js`. Saved lists use positions (wishes, papers, floors, capes), so only add to the end of them.
- Any new line for Wally needs a recording from the author: tell them the exact words.
- Add furniture in `ITEMS`; acts are data. Anything new must work with mouse, touch and controller (the controller moves a pointer that clicks the page).
- Walls that only cast shadows are in `scene.userData.shade`; `js/post.js` hides them from the ambient occlusion pass.
- See-through things need `depthWrite: false`: `lib/postprocessing/GTAOPass.js` is changed to skip those (and sprites), or they turn into black blocks on ultra and max.
- Speed: `node test/speed.mjs high 11` breaks a frame down; compare before and after any graphics work. What each setting costs is in `QUALITY` (`js/post.js`) and `quality()` in `js/house.js`. Make materials with `js/mats.js` (medium and high get cheaper ones) and rounded boxes with `rbox`. Things in the reflections are drawn again: add big scenery to `skip` in `js/main.js`.
- Never do slow work in one go while playing: queue it (`want`, `sim.ready()` in the loop). `node test/hitch.mjs` shows what freezes the picture; `node test/soak.mjs` plays a busy life looking for errors and a clock that stops.
- Tests: `node test/play.mjs acts`, `life`, `ui`, `love`, `talk` and `extras`. They can run at the same time. `window.WH` exposes the game.
