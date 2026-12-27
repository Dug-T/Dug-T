# Nae Sense At Aw Soccer

A daft football game for the browser, in retro pixels or in 3D, in the spirit of the fast football games of the Amiga days. It is an original game: the code, sprites, sounds, music, clubs and players are all its own. Players wear hats.

Open `nae-sense-at-aw-soccer/index.html` from any web server (GitHub Pages works). Nothing needs installing; every sprite, 3D model and sound is made in code.

## Controls

| | Move | Pass | Shoot | Tackle | Malky |
|---|---|---|---|---|---|
| Keyboard | Arrows or WASD | J, Z or Enter | K, X or Space | L, C or Shift | I or V |
| Two players: P1 | Arrows | J | K | L | I |
| Two players: P2 | WASD | F | G | H | T |
| Xbox controller | Stick or d-pad | A | B or RT | X or RB | Y or LB |
| PlayStation controller | Stick or d-pad | Cross | Circle or R2 | Square or R1 | Triangle or L1 |
| Phone or tablet | Left thumb | Blue button | Red button | Yellow button | Purple button |

- **Pass** goes straight away to the team-mate you're facing. Without the ball it changes player.
- **Shoot** charges while held: longer is harder.
- **Malky** skelps the nearest opponent. Hats come off and it's a scrap, but the other side get a free kick.
- **Tackle** slides in.
- **Pass or Shoot under a high ball** jumps for a header.
- **Aftertouch:** just after a kick, keep steering. Sideways bends the ball, pulling back lifts it.
- **Throw-ins, corners, free kicks, penalties:** aim with the stick, then pass short or shoot long.
- P or Esc pauses, M mutes.

## Retro and 3D

**Version** on the title screen (and the pause menu) switches between the 3D game, which it starts with, and the retro one, and is remembered. Both draw the same match, so they play exactly the same. The 3D version uses fewer pixels if the device is struggling, and goes back to retro if there's no 3D to be had. It uses [three.js](https://threejs.org) (MIT licence, in `lib/`).

## Modes

- **Friendly** and **Two Players** (one keyboard, or gamepads).
- **The Daft Cup:** 16 teams, knockout. A draw goes to next goal wins, with a player from each side going home for tea every 20 seconds.
- **The League of Sorts:** 8 teams, 7 matches. Cup and league progress is saved in the browser.

## Nonsense

It starts on Utter Nonsense; turn it down or off before a match. A dog that steals the ball, a seagull that carries it away, gales, banana skins, moles, a beach ball, a flock of sheep, a Highland cow you'll bounce off, a wild haggis at your ankles, a piper who makes everyone near him dance, pies (eat one to run faster), thick sea mist, big heids and a cloud of midges. They're dealt like cards, so you see them all before one repeats.

There are five pitches, and each plays differently: grass, bog (slow and heavy), snow (slippy), beach and car park (bouncy).

## Banter

The players argue in Scots, in speech bubbles and out loud, about fouls, tackles, goals, misses, throw-ins, fights and whatever has wandered on to the pitch. The voices are recordings in `sound/voices.bin`, played through the game's own sound. **Player Voices** turns the talking off and leaves the bubbles. All the lines are in `js/lines.js`; after changing one, `tools/voices.py` records it again.

The voices were made with [Piper](https://github.com/OHF-Voice/piper1-gpl) and a model trained on the [CSTR VCTK Corpus](https://datashare.ed.ac.uk/handle/10283/3443) (University of Edinburgh, CC BY 4.0), using its Scottish speakers.

## Controllers and consoles

Xbox and PlayStation controllers work over USB or Bluetooth on a computer, phone or tablet: connect one and press a button. The game shows the right button names, rumbles where the browser allows it, and pauses if a controller drops out. For two players, use two controllers, or one controller against the keyboard: whoever starts the match is player 1. Menu/Options pauses.

Links tapped in Facebook and similar apps open in the app's own browser, where controllers often don't work on an iPhone ([WebKit bug 269292](https://bugs.webkit.org/show_bug.cgi?id=269292)). `js/inapp.js` spots this and offers Safari instead.

On an iPhone or iPad, tap the screen once for sound: Safari doesn't count controller buttons as permission to play it. The game says so until you do.

On an **Xbox Series X|S**, open the game's page in Microsoft Edge. If the controller moves a pointer instead of the players, hold the Menu button to swap Edge over to game controls. A **PlayStation 5** has no proper web browser, so playing on the console itself isn't supported; its controllers are. Neither has been tested on a real console.

## Fights

As in ice hockey, a bad tackle can turn into a scrap: hats come off, everyone makes a ring, and the loser gets 20 seconds in the sin bin. Press Malky to start one yourself and get the first dig in, or press Tackle beside an opponent just after the whistle. Pass jabs, Shoot wallops, Tackle blocks. Jabs stop a wallop, wallops break a block, blocks soak up jabs, and non-stop jabbing tires you out. Set how often under **Fights**, or turn them off.

## Half time

A UFO turns up and takes a player from whichever side is losing (or either, if it's level). He's back for the second half, green and a good bit faster. Any button skips it, and turning Nonsense off cancels the visit.

## Files

- `js/sim.js`: the match engine, with no drawing in it. `js/data.js`: clubs, formations, pitches.
- `js/render.js`, `js/sprites.js`, `js/font.js`: drawing. `js/render3d.js`: the 3D version. `js/audio.js`: sound. `js/input.js`: controls. `js/main.js`: menus, cup, league, replays.
- `node test/sim.mjs [matches] [first]` plays whole matches and checks nothing breaks; `node test/controls.mjs [matches] [level]` checks the controls and the difficulty.

## Version history

- **2.5:** choosing Safari from inside Facebook stops the game that's left behind, sound and all.
- **2.6:** more for 3D mode: five goal celebrations (aeroplane, knee slide, backflip, dancing, jumping), beards, coloured boots and a captain's armband, the scorer's face on the scoreboard, blades of grass that sway, shadows from all four floodlights, phone lights in the crowd, breath on cold nights, splashes in the puddles, thunder and lightning over the bog, and a steam train on a viaduct.
- **2.4:** opened inside Facebook, Instagram, Messenger, TikTok or Snapchat, the title screen offers a button to the proper browser, as iPhones often don't pass controllers on to pages inside other apps.
- **2.3:** sound is on from the first tap, wherever that tap lands, and back on for anyone who had it off (it can still be turned off).
- **2.2:** a thousand spoken lines, with the linesmen joining in and the managers crowing over goals. In 3D: northern lights and light beams at night, a rainbow over the bog, Nessie looking over the stand, shots that go on fire, a flag that unrolls over the crowd for a goal, bigger fireworks, subs on the benches, gulls, daft things beside each pitch, and a card you can see.
- **2.1:** starts in 3D (Retro is still there under Version); a ref who follows play and shows cards, linesmen with flags, and two managers on the touchline, all with things to say; nearly 700 lines of arguing. In 3D: patterned strips, players who watch the ball, footprints and slide marks that stay on the pitch, reflecting puddles with rain on them, drifting cloud shadows, dugouts, photographers, a scoreboard, goal messages on the boards, fireworks, an airship, and new cameras for kick-off and goals.
- **2.0:** players no longer spin round while waiting for a kick-off, free kick, penalty, corner or throw-in: they stand, stretch, wave, bounce and argue. Matches in the afternoon, evening or under floodlights; turf, mud, sand and snow kicked up; a streak behind hard shots; nets that bulge; coloured smoke, camera flashes and flags in the stands; talking faces; and in 3D, a sky, hills and a castle, reflections, and a wave going round the crowd. More than twice as much arguing, with lines for the score, the pitch, the time of day and every kind of kick.
- **1.9:** a 3D version of the whole game, picked with Version on the title screen. The retro version is unchanged.
- **1.8:** computer players no longer stand still: they shuffle about, close you down if you dawdle on the ball, and there's a reminder when everyone's waiting for you to take a throw-in or free kick.
- **1.7:** a new name, Nae Sense At Aw Soccer (it was Unsensible Soccer), and a new address. The old address sends people here.
- **1.6:** a Malky button that starts a fight; new recorded Scottish voices that don't hold the game up or knock the sound out; smoother play, with quicker sea mist; the trailer and a page for sharing it.
- **1.5:** eight new kinds of nonsense, with Utter Nonsense as the starting setting; players argue in Scots, in bubbles and out loud.
- **1.4:** sound on iPhone when playing with a controller: it's only started by a real tap, a message asks for one, and switching Sound on starts it afresh.
- **1.3:** sound: starts from a controller, comes back after a call or switching apps, no longer builds up a backlog, and says so if the browser is blocking it. Controllers: the right player in two-player matches, raw-order Xbox pads, short wireless drop-outs ignored, Edge on Xbox sending buttons as keys.
- **1.2:** Xbox and PlayStation controllers: right button names, rumble, d-pad menus, pause on disconnect; full screen; television-safe edges.
- **1.1:** separate Pass, Shoot and Tackle buttons, changing player, full-speed touch running; fights and the sin bin; the half-time UFO.
- **1.0:** first version.

## Trailer and sharing

`share/` holds the trailer, the Facebook post picture, the link preview picture and a page with the post ready to copy: https://dug-t.github.io/Dug-T/nae-sense-at-aw-soccer/share/. They're all drawn by the game engine; `node tools/trailer.mjs` makes them again (`stills` for just the pictures, `preview` for a quick look at the shots; the whole film takes a while, as the 3D is drawn without a graphics chip). It needs Playwright and ffmpeg.
