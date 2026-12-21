# ASHBOUND: Survive the Eruption

- Every update gets a new version number, going up by 0.1 (1.1, 1.2, 1.3...). Bump `VERSION` in `js/version.js`, add the update's changes to the top of `CHANGES`, and add the same summary to the Versions list in `README.md`.
- Mention the new version number in the commit message and the pull request title.
- Files in `js/` are loaded through the version-stamped loader at the bottom of `index.html`. If you add a new file to `js/`, add its name to the `files` list there, or it can be served stale from the browser cache.
- Everything is generated in code (terrain, textures, models, sound). No asset downloads at runtime; Three.js is bundled in `lib/`.
- Co-op (`js/coop.js`) uses the bundled `lib/peerjs.min.js`, loaded only when co-op is chosen, and the public PeerJS broker to introduce players; game data then flows browser to browser. The game browser (`Lobby` in `js/coop.js`) has no server: the first host to claim the `ashbound-lobby-v1` peer id keeps the list of games, other hosts register with it, and another host takes over if it leaves. For local testing run a PeerServer and open the game with `?peerhost=127.0.0.1:9000`.
- The game must stay playable on phones (touch), PC and Mac (keyboard and mouse) and on game controllers. Test the Low graphics setting as well as High.
- Controllers use the browser's standard (Xbox) layout, mapped in `PAD` in `js/input.js`. Menus are driven by `js/padnav.js`: any button, select or input on the front-most `.screen` can be reached with the D-pad, A presses it, and B clicks the screen's button whose id ends in Back, Close or Cancel. Give new screens a back button named that way. Co-op allows `MAX_PLAYERS` (in `js/coop.js`).
- `window.ASH` exposes the live game objects for debugging and automated tests (`ASH.game`, `ASH.player`, `ASH.volcano`, `ASH.npcs`, `ASH.props`, `ASH.world`).
- The App Store / Google Play version lives in `../ashbound-app` (Capacitor). After changing the game, run `npm run sync` there so both native projects get the new code; bump the app's version and build numbers for each store upload. See `ashbound-app/STORE-GUIDE.md`.
