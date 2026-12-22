# Resident Wally

- Every update gets a new version number, going up by 0.1 (1.1, 1.2, 1.3...). Bump `VERSION` in `js/version.js`, add the update's changes to the top of `CHANGES`, and add the same summary to the Version history in `README.md`.
- Mention the new version number in the commit message and the pull request title.
- Files in `js/` are loaded through the version-stamped loader at the bottom of `index.html`. If you add a new file to `js/`, add its name to the `files` list there, or it can be served stale from the browser cache.
- Everything is generated in code (terrain, textures, models, sound). No asset downloads at runtime; Three.js is bundled in `lib/`. The only image is `img/wally.jpg`, the reference photo of Wally on the title screen. The one video is `trailer.mp4` (Watch Trailer on the title screen), recorded from the game itself; the service worker leaves it uncached so it can stream. `features.html` is the page to share (TikTok bio, Facebook): trailer, features, controls and share buttons. Its pictures (`img/share.jpg` link preview, `img/trailer-poster.jpg`, `img/shots/`) are stills from the trailer; link previews need absolute `https://dug-t.github.io/Dug-T/resident-wally/...` URLs.
- Xbox controller support is a must from the title screen onwards: every menu is navigable with the D-pad / left stick, A and B. Keep `js/input.js` as the single place controls are read.
- The game must stay playable with keyboard and mouse, controllers, and touch. Test the Low graphics setting as well as High.
- On phones and tablets the on-screen controls hide while a controller is in use (`Touch.setActive` in `js/input.js`) and come back on the next touch; menus redraw with the matching hints.
- `window.RW` exposes the live game objects for debugging and automated tests (`RW.G`, `RW.P`, `RW.world`, `RW.spawnE`, `RW.startGame`).
- `js/world.js` patches three.js's fog shader chunks at load (ground mist and moon haze for every material), and `js/post.js` reads the scene's depth on High and Ultra (moon shafts, aim focus, Ultra's ambient occlusion). The moon's direction is written in three places (the sky, the fog chunk, `MOON_DIR` in post.js); keep them the same.
- The world layout (positions of every area) lives in `L` in `js/world.js`; story flags and objectives live in `js/main.js`.
