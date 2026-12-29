# Dead Man's Tide

*The tide that carries you out does not always bring you back.*

A 3D pirate ship game that runs in the browser. Trade broadsides with rival pirates, knock down their castles, bring down their masts, then storm their decks sword in hand. The crew are fully voiced and will not be quiet.

**Watch trailer** on the title screen shows most of it (`trailer.mp4`, filmed from the game by `tools/trailer.mjs` and cut by `tools/trailer-cut.py`).

Open `dead-mans-tide/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js is in `lib/`, every model, texture and noise is made in code, and the voices are in `voice/`.

## The voyage

Five pirate lords hold five castles. Take them all, in any order, and Dread Captain Mordecai Bile comes looking for you in the Widow's Grin. Beat him and the sea is yours.

- **At sea.** Guns fire from the sides, so turn the ship to face the enemy with one. Round shot holes hulls and castles, chain shot cuts down masts and sails, fire shot sets her alight, grape shot thins the crew before you board. Aim near a target and the gunners find the range.
- **Storming a ship.** When her sails are all down she cannot run. Come alongside, slow down and storm her. Fight across the deck with your mates and beat the captain. She strikes her colours, and you either take the gold and scuttle her, keep her as your own ship, or have her sail and fight beside you. It pays far better than sinking her.
- **Castles.** Knock down every tower and the guns fall silent. Then come in close and land your crew: fight through the breach and the courtyard, and beat the pirate lord, for double the gold and a keep left standing. Or stay aboard and shell the keep too. A fallen castle flies your flag and mends your ship.
- **Wallyman** can be your captain, in his own blue ship with his portrait on the sails. Choose somebody else and he turns up as a rival: beat him on his own deck and the Jolly Wally is yours.
- **Powder barrels** roll off the stern and go up when an enemy sails close.
- **Treasure maps** turn up on ships you storm. X is on your chart and on a beach: stop close by and send the boat.
- **The Kraken** sleeps off Kraken's Rest, in the south. Shoot its arms, and hit one as it rears back to stop the blow. Beaten once, it stays beaten.
- **The Weeping Nell** is a ghost ship that sails at night and fades at dawn.
- **Paint your ship** from the title screen or the shop at Rum Cove: sails, hull, stripe and emblem, or your own photo, which never leaves your device.
- **Devil's Crown** is a volcano. When it erupts, keep moving.
- **The treasure fleet** sails by now and then: a galleon full of gold, with guards.
- **Captain's Fury** builds up as you fight. When the bar is full, press R (RB, or Fury on a phone) to flatten everybody around you.
- **Bounties** wait on the board at Rum Cove, one at a time.
- **Photo mode** is on the pause menu.
- **Rum Cove** (the pale dot on the chart) mends the ship and sells seven upgrades, three levels each.

## Playing online

Press **Play online** on the title screen. Public games are in a list: pick one and you are in, no codes. Or host your own:

- **Hunt together:** rivals, castles and storms side by side. Everybody is paid for everything, and takes the gold, ship and upgrades home. Castles taken count towards the host's voyage.
- **Battle:** everybody for themselves in equal ships, first to 3, 5 or 10 sinkings.
- **Public** games show in the list. **Private** games never do: pause and press **Invite friends** to send a link. The link works for public games too.

When a friend storms a ship or a castle, sail close and press the button to **join their fight**. If you go down, your friends fight on.

Up to eight can play. Pause for a microphone button, and press T (or Shout) to insult everybody. It works like Mean Life: there is no game server. Free public message services (HiveMQ's, or EMQX's or Mosquitto's) carry the list and introduce players, whose browsers then link directly, or keep going through the service if a network blocks that. The host's browser runs the sea, so the game ends when the host leaves, and the host should keep it on screen. Everyone needs the same version. Your photo is never sent: friends see a skull instead. The Kraken, consorts and photo mode stay in the single-player game.

## Weather

Fronts roll through: fair, fog, rain, storm and tempest. In a tempest the sea stands up. Show the waves the side of the ship, or carry too much sail, and she heels; if the bar fills she capsizes and is lost. Point the bow (or the stern) at the waves, take in sail, and run for Rum Cove, where the water is sheltered. White lines on the chart show the waves, and a thick one is a giant wave. Rivals can capsize too.

Day turns to night. The game saves itself on your own device.

## Controls

| | Keyboard and mouse | Controller | Touch |
|---|---|---|---|
| Sails | W / S | D-pad up / down | Sails + / − |
| Steer | A / D | Left stick | Stick |
| Look and aim | Mouse | Right stick | Drag |
| Fire | Left click or Space | RT | Fire |
| Spyglass | Right click | LT | Spyglass |
| Change shot | Q, or 1 2 3 4 | Y | Shot |
| Powder barrel | X | X | Barrel |
| Storm, dig or dock | E | A | Button on screen |
| Chart | M | View | Tap the chart |
| On deck: slash, block, pistol, dodge | Left click, right click or Shift, F, Space | RT or X, LT, Y, B | Buttons |

Block just as they swing to parry. P or Esc pauses, N mutes. Settings has separate volumes for voices, effects and music, and four levels of graphics.

## The voices

`tools/script.txt` has every line. `tools/make-voices.py` records them and `tools/make-shanty.py` sings "Drunken Sailor" (traditional), both using [Kokoro](https://github.com/thewh1teagle/kokoro-onnx), an open speech model (Apache 2.0). They are computer voices, not recordings of real people.

## Version history

- **1.0**: A new cut of the trailer, led by Wallyman.
- **0.9**: Friends can board ships and storm castles together. A trailer. Better smoke and fireworks.
- **0.8**: Play online with up to eight: hunt together or battle, in public games from a list or private ones by link, with voice chat and shouting.
- **0.7**: Paint your ship (or put your own photo on the sails), a live volcano, the treasure fleet and Captain's Fury. Graphics: lava, ash and glow, coral reefs, fireworks and weathered hulls.
- **0.6**: Storm castles on foot, with musketeers, powder kegs, reinforcements and the pirate lord at the keep door. Graphics: waterfalls and jungle, castle courtyards, better clouds, fire and explosions, and pirates with cloth, rim light and shadows.
- **0.5**: Real weather. Fog, rain, storms and tempests with high, choppy seas, capsizing, giant waves, waterspouts, lightning strikes, crew washed overboard, and a lead keel to buy.
- **0.4**: A new name (it was Strike Yer Colours). Consorts that sail and fight beside you, a ghost ship at night, bounties, fire shot and a photo mode. Graphics: glowing wakes and shooting stars at night, rainbows after storms, water on the lens, torches and campfires, and an Ultra setting.
- **0.3**: The Kraken, treasure maps and buried gold, powder barrels, dolphins, a whale and gulls. Graphics: shot holes, cloud shadows, lantern light, lightning, lens flare, wet decks and beach flowers.
- **0.2**: Wallyman the pirate. Play as him in the Jolly Wally, with his face on every sail, or meet him as a rival if you are somebody else.
- **0.1**: First version: sailing, three kinds of shot, four sizes of ship, five castles, boarding fights, a port, two captains, the voiced crew and Mordecai Bile.
