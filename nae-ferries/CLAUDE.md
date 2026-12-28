# Nae Ferries

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the rules (no drawing, sound or page code, 60 steps a second), `js/view.js` the 3D picture, `js/models.js` every model and texture, `js/sea.js` the sea and sky (the waves are written twice, in JavaScript and in the shader: change both), `js/audio.js` the noises, `js/main.js` the page, controls and messages. The rules tell the page what happened through `sim.events`.
- In the rules z grows towards the bow; in the picture that is -z.
- After changing a rule run `node test/play.mjs` (bots with one to four crew). After changing the page run `node test/page.mjs desk` and `node test/page.mjs touch`; after changing the controls, `node test/controls.mjs` too.
- The first player uses whatever was picked up last (`input()` in `js/main.js`): never make a controller that is only plugged in, but not used, shut out the keys or the screen.
- A crew member must never be left holding something with dead controls: whatever a device does, no news from it means let go.
- A shader mistake only shows as a page error, so always run the page test after touching one. When a device struggles, `view.easier()` drops the glow first, then pixels.
- Cargo creeping to one side and tipping the boat unless somebody drags it back is the heart of the game. Keep it.
- It must stay playable with keys, controllers and touch. Keep the language clean, and the ferry company, boat and places made up.
- Online: `js/net.js` makes the connections (the same way as Ashbound and Resident Wally: PeerJS in `lib/`, its public meeting point, no server of ours) and keeps the games list, which one host looks after for the others under a well-known name. `js/main.js` decides what the messages mean.
  - The host runs `sim.step`. Guests run `sim.coast`, which only guesses between messages and decides nothing (`sim.guest`). Anything new that changes during a crossing must go in both `pack` and `unpack` in `js/sim.js`, and a new `say` type in `EVENTS` in `js/main.js`.
  - Everything that arrives is somebody else's text: check numbers, look names up in tables, and escape before showing.
  - Rocks, salvage and cargo are not sent: both sides make them from the same seed and route, so nothing in the `Sim` constructor may use `Math.random`.
  - Run `node test/online.mjs <folder of the npm package "peer">` after touching any of it. Change the version when the messages change, as different versions refuse each other.
- Messages (`#say`) must stay clear of the boat; `test/page.mjs` checks. `test/routes.mjs` takes pictures of the fog and night routes.
