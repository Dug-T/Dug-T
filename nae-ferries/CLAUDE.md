# Nae Ferries

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the rules (no drawing, sound or page code, 60 steps a second), `js/view.js` the 3D picture, `js/audio.js` the noises, `js/main.js` the page, controls and messages. The rules tell the page what happened through `sim.events`.
- In the rules z grows towards the bow; in the picture that is -z.
- After changing a rule run `node test/play.mjs` (bots with one to four crew). After changing the page run `node test/page.mjs desk` and `node test/page.mjs touch`.
- Cargo creeping to one side and tipping the boat unless somebody drags it back is the heart of the game. Keep it.
- It must stay playable with keys, controllers and touch. Keep the language clean, and the ferry company, boat and places made up.
