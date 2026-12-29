# Nae Wings GP

- Every update goes up by 0.1 with `node tools/bump.mjs 0.9` (it writes `js/version.js` and lists every script with its version in `index.html`, so run it after adding a file to `js/` too), and adds a line to "Version history" in `README.md`.
- The owner named it Nae Wings GP (0.9; it was F1 in 0.6 and F Wan in 0.7), and may change it again. "F1" is a trademark, which is why it went: remind the owner if it is wanted back. The folder, the web address, the saved settings' `nw_` keys and `ROOT` keep the old short name so that links and saves still work.
- The owner only wants a few people to have the link. Keep the `noindex` in `index.html`, and don't link to the game from the other games or lists.
- `trailer.mp4` is filmed from the game a frame at a time: `node tools/trailer.mjs <folder>` films every scene, listens to them and joins it all with the music from `tools/trailer-music.py`. It takes about half an hour without a graphics card.
- Teams, drivers, sponsors and circuits have made-up names. Never use the real ones, or the name of the old game that inspired this, in the game or its page description. Wallyman Racing stays on the grid (the owner asked).
- No drawing, sound or page code in `js/track.js`, `physics.js`, `driver.js`, `race.js` or `codec.js`: the tests run them in node. `ground()` in `js/track.js` is shared by the physics and the picture, so what you see is what you drive on.
- Headings: `a` points to (sin a, cos a), turning left makes it bigger, `lat` is positive on the left. In a car x is left, y up, z forwards.
- `js/tracks.js` lists each circuit as straights and bends. `js/track.js` closes the loop and stretches it to `km`. Both ends of an online race must build the same road, so nothing there may use `Math.random`.
- Robots use the same physics as people, with no cheating. Their times at skill 1 are kept within about ten per cent of the 1967 pole in `pole`.
- `js/net.js` and `js/mqtt.js` came from Mean Life, with their own `ROOT`. `js/online.js` decides what the messages mean. Everything that arrives is a stranger's: check numbers, look names up in tables, `clean()` words and `esc()` before showing.
- Changing the layout in `js/codec.js` or any message breaks games between versions: change `ROOT` in `js/net.js` when you do.
- The picture must not change size or sharpness while somebody is driving: a struggling device may only lose detail. No flashing.
- The owner noticed plain far-off cars and trees: keep the distances in `Scenery` (`near`, `lush`, `reach`) and `farAt` in `js/carmodel.js` long, and a far car the same shape and colours as a near one.
- After changing a circuit run `node test/roads.mjs` and `node test/drive.mjs`; the physics or robots, those and `node test/race.mjs` and `node test/hands.mjs` (a pretend person with slow reactions); pit stops, wear and damage, `node test/pits.mjs`; practice and qualifying, `node test/sessions.mjs`; the page, `node test/page.mjs`; anything online, `node test/online.mjs`; the engine, `node test/sound.mjs`. `node test/shots.mjs <folder> <track> 0.3:cockpit` takes pictures. Drawing is done in software there, so it is slow; that says nothing about real speed.
