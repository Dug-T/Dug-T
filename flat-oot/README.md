# Flat Oot

*If in doubt.*

A daft Scottish rally game that runs in the browser. Gravel, tarmac and snow, six made-up vehicles, and a co-driver who reads you the road and will not be quiet about the rest.

Open `flat-oot/index.html` from any web server (GitHub Pages works). Nothing to install: Three.js is in `lib/`, every car, tree and noise is made in code, and the co-drivers are recordings in `voice/`.

**Watch trailer** on the title screen shows most of it (`trailer.mp4`, or `trailer-upright.mp4` for phones, filmed from the game by `tools/trailer.mjs` and cut by `tools/trailer-cut.py`).

## Ways to play

- **Race online.** Up to eight on the road at once. See below.
- **Rally.** Seven rivals, on total time: seven rallies, from the Wally Rally (three stages, where to start), through the Bonnie, Dreich Nicht, Baltic, Tar and Cobbles and Big Yin rallies, to the Hale Jing Bang (all twelve). The car stays bashed between stages unless you mend it: properly for ten seconds, or half of it for free with tape.
- **Stage of the day.** A new road every day, the same for everybody.
- **Single stage.** Your best run comes back as a ghost to chase.

## The stages

| | Surface | |
|---|---|---|
| Glen Clatter | Gravel | Forest, a water splash, jumps |
| Skelpit Shore | Tarmac | Sea on one side, stone walls on both, sheep |
| The Cauld Snell | Snow | Dusk, headlamps, snow banks |
| Dreich Moor | Wet gravel | Rain, thunder, puddles, two fords |
| The Mirk Wood | Gravel | Deep forest at night, under a moon |
| Stormy Heid | Wet tarmac | Rain and dark together, and a lighthouse |
| The Merry Dancers | Snow | Midnight, under the northern lights |
| Heather Brae | Gravel | Purple hills, lochs and a low sun. Fast |
| Bluebell Den | Gravel | A spring wood full of bluebells |
| Haary Sands | Tarmac | Thick fog off the sea |
| The Auld Toon | Cobbles | Down the middle of a town at dusk |
| Ben Baltic | Snow | High up in bright sun |

## The cars

| | Drive | |
|---|---|---|
| Wee Nippy | Front | Forgiving |
| Stag Turbo 4 | Four | Quickest, bangs and pops |
| Auld Skelper | Rear | Mostly sideways |
| The Wallymobile | Four | Fins, a cape and a jet. Slide or fly to fill the jet, then let it go |
| Boab's Chip Van | Four | Hatch open, fryers on, a giant poke of chips on the roof until you hit something |
| Auld Fergus | Four | A tractor. Slowest on the road, but grass hardly slows it, so go through the field |

## Damage

The car crumples at the end or the side that was hit, and bits come off as it gets worse: mirrors, bumpers, skirts and wing. A hit side cracks the glass, and the bonnet, boot or door there works loose, flaps, and tears off. Enough hard knocks on one corner and the wheel goes too. It can lose two, and still be driven, slower and pulling to that side.

A bashed front end leaks, and so does an engine kept on the red line in too low a gear (manual only). When the **Engine** bar appears, ease off and it cools. If it fills up, the engine blows.

A blown engine or a car with nothing left breaks down. It rolls to a stop and is patched up after a few seconds, which adds 30 seconds, or just the wait in an online race. R does it at once.

## Controls

| | Keys | Controller | Touch |
|---|---|---|---|
| Steer | A D or arrows | Left stick | Slide on the left |
| Go and stop | W S or arrows | RT and LT | Pedals on the right |
| Handbrake | Space | A or RB | Handbrake |
| Gear up, down (if manual) | E, Q | RB, LB | ▲ ▼ |
| Jet (Wallymobile) | Shift or F | B | Jet |
| Shout, online | 1 to 4 | Down on the d-pad | |
| Back on the road (+5 s) | R | Y | ⟲ |
| Camera | C | X | ◉ |
| Pause | P or Esc | Start | ❚❚ |

Backspace starts the stage again and M mutes. With manual gears on a controller, RB and LB are for the gears, so the handbrake is A and the camera is X.

## Pace notes

"Left four, tightens, into right two": the number is how tight the corner is, from one (a hairpin) to six (nearly straight). A bigger number is how many metres until the next thing. The same notes are on screen, red for slow and green for fast.

## Racing online

The host can start whenever they like. Once two or more are in, everybody also gets a **Vote to start** button: when more than half have pressed it, the race starts five seconds later, unless somebody takes their vote back. Up to eight people can race, and robots fill the grid up to six.

Press **Race online**. Open races are in a list: pick one and you are in, no codes. Or start your own, open to everybody or for pals only by link. The host picks the stage (any of the three, the stage of the day, or a new road made up on the spot), and whether cars bump and robots fill the empty places. Points add up from race to race, and whoever has fewest starts at the front.

Going back on the road costs you time standing still, not five seconds. Voice chat is there too, off until you turn it on.

There is no server of ours. Races are listed through a free public message service, and browsers link straight to the host's where networks allow. The host's browser runs the race, so it has to stay open.

## Be the co-driver

Press **Record your own** in the garage, or open `record.html`. Read out the lines, and your voice is in the choice of co-drivers on that device. Wallyman fills in for any line left out. Nothing leaves the device unless you export it.

To put a voice in the game for everybody: press **Export for the game's release**, then run `python3 tools/add-codriver.py flat-oot-co-driver.json`.

## Medals, badges, replays and photos

Every stage has a gold, silver and bronze time, and there are nineteen badges to find. After a stage, **Watch the replay** plays it back from the roadside, the helicopter or the car, in slow motion if you like. **Photo**, in a replay or from the pause menu, stops everything so that you can walk round the car and save a picture. **Options** has miles per hour, full screen, sound and graphics.

## The world board

The stage of the day has a **World board**: drive it, then send your best time in with a name. There is a new board every day. It uses the same free public message service as the list of races, so there is no server of ours, nobody checks the times, and a name you send can be seen by anybody.

## Challenge a pal

After a stage, **Challenge a pal** makes a link with your time on it. Whoever opens it gets that stage, with you among the rivals. The time is only what the link says: nothing checks it.

## Version history

- **2.2** Doors, bonnets and boot lids work loose, flap about and tear off, each when its own side of the car has had enough. Windscreens and windows crack. The first time you open the game after an update it says what is new, and the version number on the title screen shows it again.
- **2.1** Proper damage. The car crumples where it was hit, thirteen bits can come off, hard knocks take wheels away (you can limp on), a bashed nose or too much time on the red line overheats the engine until it blows, and a car that is past it breaks down and is patched up for 30 seconds.
- **2.0** Cars in an online race no longer pass through each other. Everybody used to see the others a moment in the past, so two people side by side each thought the other was behind. Now each browser works out where the others are at this moment, and both drivers feel the knock. Robots steer round slower cars.
- **1.9** Steering on a phone answers about three times as strongly to an ordinary slide of the thumb, with no dead spot and hardly any delay. Tilting is quicker too, and Gentle and Sharp are still in Options.
- **1.8** Manual gears, off until you choose them in Options (E and Q, RB and LB, or arrows on a phone), and a choice of four fields of view, in Options and from pause.
- **1.7** Five new stages (Heather Brae, Bluebell Den, Haary Sands, the Auld Toon and Ben Baltic) and four new rallies. Fields of real grass and wild flowers, mountains on every horizon, rock where the ground is steep, light through leaves. Once two are in an online race, everybody can vote to start it.
- **1.6** More grip on snow. It felt like ice; now it is nearer gravel, and still slides when you ask it to.
- **1.5** Controllers work properly in the menus: left and right stay in their row, the highlight always shows, holding the stick keeps moving, a second pad or a headset no longer hides yours, and quick presses are not missed on slow computers. A Driver button on the title screen, in the garage and in online races to change your name.
- **1.4** Much stronger brakes: from 100 km/h on gravel the car stops in about 23 metres instead of 36, and it stays straight, even with some lock on.
- **1.3** You can hold a slide on the throttle now, after a player worked out exactly what was wrong: power no longer washes the nose wide. Steer into the slide and keep your foot in to hold it, straighten up and the car settles. A rally can be carried on after closing the page, and your name goes on the car and the results.
- **1.2** Fixed a big black box that could cover the screen on some PCs, most easily seen after switching to another window and back.
- **1.1** An upright trailer for phones, and the chip van and the tractor in both. Save either from the game.
- **1.0** A world board for the stage of the day. Boab's Chip Van and a tractor called Auld Fergus. Tilt your phone to steer, if you like.
- **0.9** Much calmer touch steering: wherever your thumb lands is straight ahead, small slides do little, and it is gentler at speed. Three feels in Options. Challenge a pal with your time. Save the trailer. Highland coos, castles, boats, fallen leaves, wipers that wipe, and a crew that leans into the corners.
- **0.8** A trailer, with Dug-T's own voice, on the title screen.
- **0.7** The picture keeps its size while you drive: a phone's address bar and a struggling device no longer change it. Full screen. Replays, a photo mode, medals, badges and miles per hour. Wet roads reflect, there is soft shade in corners and under things, a blurred background in the garage and photos, wind turbines on the hills, and the telly's helicopter overhead.
- **0.6** Every visit starts with the view from behind the car, whichever camera was used last.
- **0.5** Four new stages with rain and night: Dreich Moor, the Mirk Wood, Stormy Heid and the Merry Dancers. Two new rallies. Rain that leans as you speed up, wet roads with less grip, thunder and lightning, a moon and stars, northern lights, a lighthouse, bonfires, lit windows, reflectors along dark roads, sheets of water at the fords and snow blowing over the road.
- **0.4** Fine graphics for everybody, phones too, and more to see: mist in the hollows, water and muck on the lens, sun flare, glowing brakes, headlamp shafts, sparks and broken glass, blowing leaves, birds, chimney smoke, camera flashes, streamers, bracken, timber stacks, and cars with doors, wipers and a sunstrip. Dug-T is everybody's co-driver to begin with, and the phone pedal says Go faster.
- **0.3** A real voice: the maker of the game joins as a co-driver, and is the first choice for new players. The recording page cuts off the click of the Stop button.
- **0.2** Race online with a list of games, the Wallymobile, cars that reach 100 km/h in about half the time, your own voice as co-driver, sound that comes back on phones after switching apps, and far richer graphics: real branches and leaves, wind, cloud shadows, puddles, sun shafts, surf, mud on the cars and flags in the crowd.

- **0.1** First version: three stages, three cars, the Wally Rally, a stage of the day, ghosts, damage, two voiced co-drivers and some sheep.
