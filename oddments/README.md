# Oddments

*Peg has lost her marbles. They're in the drawer somewhere.*

A physics platformer about a clothes peg among the giant odds and ends of a house. Play it, then make your own levels and share them with a link. One to four players on the same screen.

Open `oddments/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js draws it and Planck (Box2D) does the physics, both in `lib/`. Every model, texture, noise and tune is made in code.

## Playing

Collect marbles and reach the jam jar. The world is three lanes deep, so if something is in the way, step round it. Night lights remember where you were. Things have weight: push them, pull them, stand on them, or sit them on a switch. Rubber bounces, soap slides, and sponge can be hung from.

| | Move | Change lane | Jump | Grab |
|---|---|---|---|---|
| Keyboard | A D | W S | Space | E |
| Second player (press 2) | Left, right | Up, down | Enter | Right Shift |
| Controller | Left stick | Up, down | A | RT or X |
| Touch (one player) | Left thumb | Flick up or down | Button | Hold button |

Alone, the arrow keys work too. Press A on another controller to join in. P or Esc pauses, M mutes. If something ends up stuck, pause and choose **Put everything back**.

Three levels: **The Kitchen Drawer**, **Doon the Shed** and **Under the Bed**. Marbles found earn Peg hats.

## Making levels

Choose **Make a level**. Add blocks, balls, ramps and gadgets; drag them about; pull the red handle to stretch. Each solid thing has a material, a lane, and a way of behaving: glued, loose, sliding, spinning, a see-saw, or on a string. Sliding and spinning things can wait for a switch of a colour. **Try it** plays it at once.

Levels are kept in your own browser. **Share** makes a link with the whole level inside it, so there is no server and no account.

Keys: Q and E turn, arrows nudge, Ctrl+D copies, Delete bins, Ctrl+Z undoes, WASD looks around.

## Not in it yet

Playing together online, a place to browse other people's levels, and stickers.

## Version history

- **0.1**: First version: three levels, the level maker, sharing by link, up to four players on one screen.
