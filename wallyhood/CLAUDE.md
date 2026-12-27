# Wallyhood

- Every update bumps `VERSION` in `js/version.js` by 0.1 and adds a line to "Version history" in `README.md`.
- 18+ for language, drink, gambling and humour only. No nudity or sexual content: Wally is based on a photo of a real person. Every character is an adult, with an age in `FOLK`. Keep the age gate (`gate` in `js/main.js`) ahead of everything else, and never store the date of birth.
- A new file in `js/` must be added to the list in `index.html`.
- `js/sim.js` is the life (no drawing or page code; it talks through `U`), `js/data.js` the words and numbers, `js/items.js` the furniture and what it does, `js/house.js` the lot, light and path finding, `js/wally.js` the bodies (with a `look` for neighbours) and their `act` poses, `js/main.js` the page, camera and controls.
- Add furniture in `ITEMS`; acts are data. Anything new must work with mouse, touch and controller (the controller moves a pointer that clicks the page).
- Walls that only cast shadows are in `scene.userData.shade`; `js/post.js` hides them from the ambient occlusion pass.
- Tests: `node test/play.mjs acts`, `life`, `ui` and `love`. They can run at the same time. `window.WH` exposes the game.
