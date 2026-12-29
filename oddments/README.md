# Oddments

*Peg has lost her marbles. They're in the drawer somewhere.*

A physics platformer about a clothes peg among the giant odds and ends of a house. Play it, then make your own levels and share them with a link. One to four players on the same screen.

Open `oddments/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js draws it and Planck (Box2D) does the physics, both in `lib/`. Every model, texture, noise and tune is made in code.

## Playing

Collect marbles and reach the jam jar. The world is three lanes deep, so if something is in the way, step round it. Night lights remember where you were. Things have weight: push them, pull them, stand on them, or sit them on a switch. Rubber bounces, soap slides, and sponge can be hung from. Peg is wood, so she floats. Fans hold her up, balloons carry her off (keep them from the pins), rope bridges sag, biscuits crumble, conveyor belts run and party poppers fire her across the room.

| | Move | Change lane | Jump | Grab |
|---|---|---|---|---|
| Keyboard | A D | W S | Space | E |
| Second player (press 2) | Left, right | Up, down | Enter | Right Shift |
| Controller | Left stick | Up, down | A | RT or X |
| Touch (one player) | Left thumb | Flick up or down | Button | Hold button |

The menus and the level maker work with a controller too: push to move the highlight, A chooses, B goes back. In the level maker, A picks up what is under the cross, X adds, Y changes, View reaches the buttons along the top and Menu tries the level.

Alone, the arrow keys work too. Press A on another controller to join in. P or Esc pauses, M mutes. If something ends up stuck, pause and choose **Put everything back**.

**Three lives each.** Pins, clockwork mice and long drops cost one. You come back at the last night light, but when everybody's three are gone it is game over and the level starts again. Lives are filled up at the start of every level, and never run out while you are trying a level you are making.

Twelve levels: **The Kitchen Drawer**, **Doon the Shed**, **Under the Bed**, **Bath Night**, **Washing Day**, **The Biscuit Tin**, **The Toy Box**, **The Last Marble**, **The Slippy Step**, **Up the Tree**, **The Attic** and **The Bells**. Marbles found earn Peg hats.

## Making levels

Choose **Make a level**. Add blocks, balls, ramps and gadgets; drag them about; pull the red handle to stretch. Each solid thing has a material, a lane, and a way of behaving: glued, loose, sliding, spinning, a see-saw, on a string (which can swing for ever), crumbling, or a conveyor belt. There are also fans, party poppers, water, balloons and rope bridges. Sliding and spinning things can wait for a switch of a colour. **Try it** plays it at once.

Levels are kept in your own browser. **Share** makes a link with the whole level inside it, so there is no server and no account.

Keys: Q and E turn, arrows nudge, Ctrl+D copies, Delete bins, Ctrl+Z undoes, WASD looks around.

## Effects

The picture has soft shadows, glow, light through the windows, reflections in ice, china and tin, weather, and a lens that blurs with distance. **Effects** in the pause menu turns the heavy ones off, and the game does it by itself where a device struggles.

## Not in it yet

Playing together online, a place to browse other people's levels, and stickers.

## Version history

- **0.3**: Controllers work in every menu and in the level maker, on phones too, including ones the browser does not recognise. Four new levels and three new places: the snow, the fireside and the attic. Party poppers, conveyor belts, ice and snow. Graphics: reflections, rays of light, falling snow, fireworks, firelight, lightning, bubbles, butterflies, a scarf of real cloth, and a more expressive Peg. Two more hats.
- **0.2**: Three lives and game over. Five new levels and two new places, the bathroom and the garden. Water, fans, balloons, rope bridges, crumbling biscuits and never-ending pendulums, all in the level maker too. A whole room behind every level, and new effects: glow, soft shadows, distance blur, light shafts, splashes, dust and sparkles. Two new hats. Being thrown or blown now keeps its speed.
- **0.1**: First version: three levels, the level maker, sharing by link, up to four players on one screen.
