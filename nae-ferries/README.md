# Nae Ferries

*The boat's late. The boat's on fire. The boat's yours.*

A daft co-op game for one to four about the worst car ferry in the Hebrides. Play alone, beside friends, or online.

Open `nae-ferries/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js is in `lib/`, and every model and noise is made in code.

## The crossing

1. **Load up** (85 seconds). Drag cars, a caravan, an ice cream van, a wedding cake, whisky, sheep and the late Uncle Hamish aboard. Balance the weight. Whatever is on the pier when you leave stays there.
2. **Sail.** Somebody steers round the rocks and into the big waves. Everybody else shovels coal, patches leaks, pumps, drags cargo back to the middle, and skelps the thing in the loch before it eats something.
3. **Dock.** Line up with the harbour lights and slow down. You are paid for what arrives, less dents, lateness and damage.

With fewer crew, the fire burns slower and she leaks less.

## Controls

| | Move and steer | Do things |
|---|---|---|
| Keyboard | WASD or arrows | Space, E or Enter |
| Sharing the keyboard: second player | Arrows | Enter or right Shift |
| Controllers | Left stick or d-pad | A, X or RT |
| Touch (one player) | Drag on the left | Button on the right |

To join at any time, press 2 to share the keyboard, or A on a second controller. The first player can swap at any time: use a controller and it takes over, touch the screen and that does. If a controller drops out, the first player carries on with the screen or keys, and anyone else waits for a controller to press A. At the wheel, up and down change speed. P or Esc pauses, M mutes.

Z, X, C and V (or a controller's bumpers, B and Y, or the small buttons on a phone) shout LEFT!, RIGHT!, HELP! and OCH! Rocks and harbour walls are solid: pull back at the wheel to reverse off them.

## Routes and the boatyard

Three routes: **Inchwheesht**, the **Isle of Haar** (fog, more rocks, a cow) and **Skerry Dubh** (at night, in a storm). Make £80 on one to open the next. Takings go in the tin and buy five upgrades. Everything is saved on your own device. Online, everybody aboard is paid, and the host's boat and upgrades are used.

## Playing online

Choose **Play online**. **Host a crossing** gives you a five-letter code and an invite link, and puts you in the games list unless you switch that off. Friends pick you from the list, type the code or open the link, and can join halfway through. Up to four crew in all, counting anybody beside the host. Everyone needs the same version: reload if it says otherwise.

- The host's game is the real one, so it ends for everyone when the host leaves, and the host should keep it on screen (browsers stop a game in a hidden tab).
- Players' browsers connect straight to each other, so their devices can see each other's internet address. A free public service (PeerJS) introduces them. A few networks (some offices, schools and mobile networks) block this.

## Not in it yet

Voice chat.

## Version history

- **0.4**: The on-screen stick is steadier: it works anywhere on the left half, a second finger or palm cannot steal it, turning round is quick wherever the thumb has wandered, and it is always on show. A controller takes over from the first player when it is used, and hands back if it goes.
- **0.3**: Play online, with a list of hosted games, codes and invite links. Three routes, a boatyard, fires, salvage, reverse gear, shouts, a piano, a portaloo, hay and Big Senga the cow. Rocks and harbour walls are solid now, and messages no longer cover the boat. Graphics: fog and night, flames, lighthouse beams, wet decks, rock and hillside detail, richer colour.
- **0.2**: Fixed being left holding a vehicle with dead controls (a controller dropping out, starting with Enter, or a missed finger lift). Jammed vehicles let go by themselves. New graphics: sea, sky, models, textures, reflections, wake, lamps and glow.
- **0.1**: First prototype: one boat, one crossing.
