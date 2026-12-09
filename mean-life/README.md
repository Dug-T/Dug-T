# Mean Life

An original first-person sci-fi shooter that runs in the browser. Chapter 1, **"Resonance"**, is playable now.

You are Sam Rourke, a maintenance tech on Level -4 of Halvorsen Deep Station. You arrive for the morning's resonance test, Dr. Okafor talks you through starting the array, and the array tears a rift open. Creatures pour through, the lights go red, and you have to fight your way to the freight lift.

Open `mean-life/index.html` from any web server (GitHub Pages works). Nothing needs installing: Three.js is bundled in `lib/`, and every texture, model and sound is generated in code.

## Controls

| Desktop | Action |
| --- | --- |
| WASD / arrows | move |
| Mouse | look; left click to fire |
| Space / Ctrl or C | jump / crouch |
| Shift | sprint |
| E | use (console, keycard door) |
| R | reload |
| F | flashlight |
| 1 2 3, mouse wheel, Q | switch weapon / last weapon |
| Esc | pause (sensitivity and volume settings) |

On phones and tablets: a joystick on the left to move, drag on the right to look, plus buttons for fire, jump, duck, use, reload, swap and torch.

## What's in Chapter 1

- **Map:** locker room → corridor → Test Chamber C (the resonance array) → security office → storage hall → Research Lab B → freight lift.
- **Weapons:** pipe wrench (melee), P-9 sidearm (12-round magazine), Breacher 12G shotgun (9 pellets, loads one shell at a time).
- **Enemies:**
  - **Gnashers:** fast, low creatures that leap at you and bite.
  - **Wardens:** tall bipeds that charge up and throw plasma bolts, and claw you up close. Headshots do double damage.
- **Pickups:** health, armor, pistol rounds, shells, and the security keycard.
- **Explosive barrels** that set each other off.
- **Scripted events:** the array failing, the lights turning red, alarms, enemies arriving through the rift, an ambush when you pick up the keycard, and a lift ride out.
- **Checkpoints:** when you die you go back to the last checkpoint, and the world is restored to how it was then.
- **Systems:** creatures find their way to you with a flow-field pathfinder, open doors, and are alerted by gunfire. There's also a flashlight, damage-direction indicators, hit markers, and a stats screen at the end.

## Code layout

- `js/main.js`: game loop, player movement, story events, pickups, doors, HUD and menus
- `js/level.js`: the map (rooms carved from a grid), props, lights, signs, items and spawn points
- `js/enemies.js`: creature AI and animation, plus the plasma bolts
- `js/weapons.js`: weapon stats, firing, reloading and the on-screen weapon models
- `js/models.js`: weapon and creature models built from primitives
- `js/physics.js`: box collision and ray casting
- `js/fx.js`: particles, bullet holes, splats and flash lights
- `js/audio.js`: synthesised sound effects and ambient loops
- `js/textures.js`: canvas-painted textures and signs

To add a room, `carve()` it and place `door()`s in `level.js`. Then add props, `item()`s and `spawns` entries.

Open the browser console and type `MEANLIFE` to inspect the live game state while testing.
