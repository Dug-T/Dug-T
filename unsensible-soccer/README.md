# Unsensible Soccer

A daft top-down football game for the browser, in the spirit of the fast one-button football games of the Amiga days. It is an original game: the code, sprites, sounds, music, clubs and players are all its own. Players wear hats.

Open `unsensible-soccer/index.html` from any web server (GitHub Pages works). Nothing needs installing; every sprite and sound is made in code.

## Controls

| | Move | Kick |
|---|---|---|
| Keyboard | Arrows or WASD | Space or Enter (F also works) |
| Two players | P1 arrows, P2 WASD | P1 Space, P2 F |
| Gamepad | Stick or d-pad | A, X or right trigger |
| Phone or tablet | Left thumb, anywhere on the left | Right thumb |

- **With the ball:** tap to pass, hold to shoot (longer is harder).
- **Aftertouch:** for half a second after a kick, keep steering. Sideways bends the ball, pulling back lifts it.
- **Without the ball:** press to slide in. If the ball is in the air close by, you jump for a header instead.
- **Throw-ins, corners, free kicks, penalties:** aim with the stick, then tap or hold.
- P or Esc pauses, M mutes.

## Modes

- **Friendly** and **Two Players** (one keyboard, or gamepads).
- **The Daft Cup:** 16 teams, knockout. A draw goes to next goal wins, with a player from each side going home for tea every 20 seconds.
- **The League of Sorts:** 8 teams, 7 matches. Cup and league progress is saved in the browser.

## Nonsense

Turn it off, or up, before a match: a dog that steals the ball, a seagull that carries it away, gales, banana skins, moles and a beach ball. There are five pitches, and each plays differently: grass, bog (slow and heavy), snow (slippy), beach and car park (bouncy).

## Files

- `js/sim.js`: the match engine, with no drawing in it. `js/data.js`: clubs, formations, pitches.
- `js/render.js`, `js/sprites.js`, `js/font.js`: drawing. `js/audio.js`: sound. `js/input.js`: controls. `js/main.js`: menus, cup, league, replays.
- `node test/sim.mjs [matches] [first]` plays whole matches and checks nothing breaks; `node test/controls.mjs [matches] [level]` checks the controls and the difficulty.

## Version history

- **1.0:** first version.
