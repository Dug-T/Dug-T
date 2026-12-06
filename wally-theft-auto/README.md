# Wally Theft Auto

An open-world, third-person 3D crime-caper for the browser starring **Wally Man**, Wallypool's caped and largely hopeless superhero.

Open `wally-theft-auto/index.html` from any web server (GitHub Pages works). Nothing needs installing: Three.js is bundled in `lib/`. All the models, textures, music and sound effects are generated in code.

## The game

- **Wallypool**: an island city of 64 blocks, with downtown glass towers, sandstone tenements, shopfronts, parks, the Clydeside Docks (with containers and a crane), red phone boxes, street lamps and a seafront promenade.
- **Wally Man**: a smooth, jointed model built from the portrait: blue suit, "WALLY MAN" chest emblem, red-orange cape that billows with speed, blue mask with flapping ties, thick black specs, ginger hair and moustache, red boots and gauntlets.
- **Cars to "borrow"**: saloons, hatchbacks, sports cars, black cabs, vans, ice cream vans and police cars. They have rounded bodies, clearcoat paint, spinning and steering wheels, working brake lights and drift handling. Cars take damage, smoke, catch fire and explode.
- **Traffic & pedestrians**: AI traffic drives on the left and follows the road network. Pedestrians walk the pavements, heckle Wally in Scots and run when trouble starts.
- **Wanted level**: five stars. Polis cars use the road grid to hunt you down, foot cops try to arrest you and, from three stars, they open fire. Break line of sight to lose them, or pay $100 at the **Wally Wash** for a respray.
- **Wally Power (Q)**: sometimes he flies, which lets you reach the rooftops. Sometimes he faceplants. Sometimes he gets one super punch that sends cars flying. Sometimes he discovers that his heat vision is just steamed-up specs.
- **Nine story missions**, started from the yellow marker outside Wally's Flat. In the first, *Special Delivery*, Wally follows his GPS (the purple route on the radar) to a white Pamazon van parked outside the depot, steals it, and has to deliver 10 parcels in 5 minutes. Then come *Fish Supper Run*, *Checkpoint Charlie*, *Pest Control*, *Hot Potato*, *The Big Flap*, *Mammy's Birthday*, *The Haggis Heist* and *Battle of Hero Square*.
- **Side jobs**: get in a black cab for **Wally Cabs** (pick up fares, beat the clock), or park the **Mr Fudge** ice cream van near Hero Square so the chimes bring customers.
- **Granda's Armoury** (red square on the radar): spend your cash on any weapon, ammo, body armour or health.
- **Stunt ramps** (orange triangles on the radar): hit them fast for slow-motion jumps and cash, with a big bonus for doing all six.
- **Wardrobe** in Wally's Flat: six outfits, from Classic to Golden Wally.
- **24 weapons** lying about town, in different spots every game, plus ammo crates:
  - Melee: Granda's Golf Club, Frying Pan, Shinty Stick, Claymore, and the Battle Bagpipes (knock over everyone around you)
  - Pistols: Wally Blaster, Auld Revolver, and the Polis Taser (drops people on the spot)
  - Shotguns: Scatter Blaster and the Gamekeeper's Double
  - Automatics: Wee Rattler (SMG), Nail Gun, Highland Rifle and Gatling Blaster
  - Wally Laser, Long Scope (a sniper rifle that zooms in when aiming) and the Super Soaker (knocks people over and puts out car fires)
  - Launchers: Tattie Gun (potatoes), Thistle Crossbow, Haggis Launcher and Caber Launcher (both explosive)
  - Dragon's Breath (a short-range flamer), the Flamethrower (long range, big flames) and Neep Grenades (thrown turnips)
  - Every weapon has its own realistic firing sound, with echoes off the buildings.
  - Tab or the mouse wheel cycles through what you've found.
- **20 hidden Golden Specs** (some on rooftops), plus health, armour, cash and Blaster-cell pickups.
- **Carjacking**: press F by an occupied car and Wally yanks the door open, drags the driver out by the collar, punches them and drives off. Grab a polis car and the driver fights back.
- **Weather** that changes every few minutes: Braw (clear), Dreich (overcast), Pishin' doon (rain), Blawin' a hoolie (storm, with thunder and lightning), the Haar (sea fog) and snow. Rain makes roads shiny and slippy.
- **Day–night cycle**: a full day lasts 24 minutes. At night the windows, street lamps and shop signs light up, with bloom.
- **Six radio stations** (R in a car), each with three songs that play in turn, with DJ chat and the song name on screen:
  - Wally FM (chiptune pop), Clyde Beats (synthwave), Pipes & Riffs (bagpipe rock)
  - Ceilidh Classics (accordion and fiddle jigs, reels and a waltz), Rave an' Scran (90s happy hardcore), Smooth Haar (late-night jazz)
- If you die it's **HOPELESS!** and you wake up at the Infirmary. If you're arrested you're **NICKED!** and released from the Polis station.
- **Rampages** (red squares on the radar): six timed challenges with a set weapon. **Rival superheroes** Captain Clyde and the Tartan Avenger turn up and race you to landmarks. At 3 stars the polis set up **roadblocks**; at 4 stars the **helicopter** comes out, with a searchlight at night.
- **Property** (green squares on the radar): buy five businesses that pay every hour. **Wally's phone** (T, the 📱 button, or Back on a controller) has a city map with waypoints, contacts who do you favours, photo mode, property and stats. **Three save slots** on the title screen.
- **The Isle of Neep**: take the ferry from the east promenade to an island with cottages, a castle ruin, sheep and the **Highland Games** (caber toss and hammer throw). At night there's a **ceilidh** in Hero Square and **fireworks** over the bay (a big show at Hogmanay).
- **Nessie**: the Loch Ness Monster is on her holidays outside Wally's flat. She can't swim on a pavement, so she wriggles after Wally wherever he goes (even chasing his motor) in a tartan bunnet, says "Och aye the noo!", and has the odd blether with him.
- **Wally's Flat**: walk through the front door (the pink ring) to go inside. Sleep in the bed (green ring, then F) to save the game, and you'll wake up there next time. Progress also saves automatically after missions.

## Installing it and moving your save
- **Install as an app:** on the title screen tap **📲 INSTALL AS AN APP** (Chrome on Android or a computer). On an iPhone or iPad, open it in Safari, tap Share, then **Add to Home Screen**. Once it's been opened online, it also plays offline.
- **Save codes:** open **💾 SAVE SLOTS** and tap **📤 CODE** next to a slot to get a code. On the other device, open **💾 SAVE SLOTS → 📥 LOAD A SAVE CODE**, paste it in and pick a slot.
- `sw.js` is the offline service worker. It always tries the network first, so updates still arrive straight away, and it only falls back to its cached copy when there's no signal.

## Using your own 3D Wally

The built-in Wally is built in code from rounded shapes skinned to a skeleton. For a much higher-quality look you can drop in your own model:

1. Make or commission a rigged, skinned model of Wally Man (Blender works well). [Mixamo](https://www.mixamo.com) can auto-rig a model and give it animations.
2. Export it as **glTF binary** (`.glb`) with the animations included, ideally named so they contain *Idle*, *Walk*, *Run*, *Jump*, *Punch*, *Sit* (for driving), *Fly* or *Fall*, and *Death*.
3. Save it as `wally-theft-auto/models/wally.glb` and push it. The game picks it up automatically and falls back to the built-in Wally if it's missing.
4. Optional `wally-theft-auto/models/wally.json` to fine-tune: `{ "height": 1.85, "turn": 0, "clips": { "idle": "MyIdle" }, "hand": "RightHand", "grip": [0, 0, 0] }`.

Keep it under about 10 MB and 50k triangles so phones cope. Only use a model you have the rights to.

## Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move / drive | WASD or arrows | Left stick |
| Gas / brake & reverse | W / S | RT / LT |
| Look | Mouse | Right stick |
| Sprint | Shift | Hold B (or L3) |
| Jump / handbrake | Space | A |
| Enter / exit car | F or Enter | Y |
| Punch / fire | Left click | RT |
| Aim | Right click | LT |
| Switch weapon | Tab | RB or D-pad right |
| Wally Power | Q | X |
| Fly down | Ctrl | D-pad down |
| Horn / radio / camera | H / R / C | B in a car / D-pad up / R3 |
| Set GPS destination | G, or tap the radar | LB or D-pad left |
| Mute / pause | M / Esc or P | Start |

Game controllers work over Bluetooth or USB, including phone controllers. Menus work on the controller (D-pad, A, B), the touch buttons hide while you use it, and it rumbles where supported. If a controller's buttons come out muddled, open **🎮 CONTROLLER** from the title or pause menu and use **SET UP BUTTONS**.

On phones and tablets there's a movement stick on the left, a camera stick next to the buttons on the right, and buttons. The **Graphics** toggle switches between High (2048 shadows, bloom, retina resolution, more traffic) and Low.

## Versions

The version number is shown on the title screen (with a "What's new" list) and on the pause screen. It lives in `js/version.js`: bump it by 0.1 for every update (1.1, 1.2, 1.3...) and add a line to `CHANGES`.

- **6.8**: Wally Man makeover: cape the right way round with a W crest, tartan lining and collar, a bouncing sporran, tailored suit panels, gold trims and boot badges, belt pouches, rosy cheeks and stubble
- **6.7**: fixed getting stuck on BUILDING WALLYPOOL after an update (an old cached copy of the page); the game now fetches the page fresh and reloads itself if loading ever fails
- **6.6**: content warning and age check on first launch (recommended 16+); under-16s play with the blood locked off; AGE CHECK button on the title screen
- **6.5**: killing shots take limbs off, headless bodies run about, legless folk crawl away, comic SPLAT! words, blood on the lens, blood pools, kickable limbs, northern lights, flickering neon signs at night, headlight and tail-light reflections on wet roads
- **6.4**: shoot limbs and heads off (with comedy blood, splats and one-legged hopping), headshots and per-body-part hits, harder-hitting guns, claymore and explosion dismemberment, BLOOD on/off setting, new title tune "Wally's Jig"
- **6.3**: fixed getting stuck in Granda's Armoury on phones: the shop scrolls, has an always-visible ✖ close button, and closes when ye tap outside it
- **6.2**: the quit goodbye screen shows step-by-step instructions to fully close the browser or app on iPhone, Android or a computer
- **6.1**: links from Facebook, Messenger and Instagram always open the game in Chrome (iPhone too, Safari if Chrome is missing), and any tap retries if the jump was blocked
- **6.0**: floating signs above all activation zones (missions, flat, shop, activities, jobs, ferry, properties), easier to get into Wally's flat, pigeon racing moved away from the front door, quit game button on the title screen
- **5.9**: smoother start (all shaders prepared behind the title screen) and fewer stutters later (sky reflections updated in place, UFO light kept in the scene)
- **5.8**: full screen game mode on phones: a tap-to-play screen hides the browser bars, and the next tap restores full screen if it is lost
- **5.7**: opened from Facebook, Messenger or Instagram, the game now opens itself in Chrome or Safari automatically
- **5.6**: opened from Facebook, Messenger or Instagram, the game now offers to open itself in Chrome or Safari, since their built-in browsers cannae turn sideways
- **5.5**: fix for the rotate screen getting stuck when auto-rotate is off (new TURN IT FOR ME button), more reliable resizing when the phone is turned
- **5.4**: install as an app with offline play, save codes to move progress between devices, mirror-like puddles after rain, sea foam, footprints and tyre tracks in snow, manhole steam and chimney smoke
- **5.3**: 25 achievements and a TROPHIES phone app, difficulty levels (Wee Bairn / Normal / Gallus), slow-motion TV replays of big jumps, gales that blow Wally about in flight, black ice on snowy nights, bigger subtitles and a calm mode
- **5.2**: about 35-40% fewer triangles per frame (lighter lamps and trees, far-off folk skip shadows), shadows every other frame on phones when slow, rain drops on the lens, golden hour and blue night grading, morning mist, sunlit dust and dusk midgies, brighter wet-road lamp glow
- **5.1**: fix for the wheels coming off cars in mid-air off ramps (they now tilt with the body)
- **5.0**: seasons by the date or from the pause menu: Christmas (snow, lights, tree, Santa's rooftop deliveries), Burns Night (wild haggis hunt, poetry battle) and Halloween (pumpkins, joke-telling guisers), plus two new outfits
- **4.9**: hero/menace reputation with cheaper or dearer shops, The Daily Neep front pages and a NEWS app, Mammy turning up in polis chases, Nessie's tail whip and hats
- **4.8**: Route 9 bus, motorbike, tractor, jet ski hire, the causeway to the mainland and Ben Wally with a downhill race, petrol station, and the ferry carries cars
- **4.7**: five-a-side fitba', pitch and putt, fishing, karaoke at the pub and pigeon racing
- **4.6**: the story finale (origin flashback, tailing the van, the Captain Clyde boss fight and credits), Wally Power upgrades, side jobs for the cast, and island jobs
- **4.5**: the Isle of Neep by ferry with the Highland Games (caber and hammer), two Nessie missions, a night-time ceilidh and fireworks, and silhouettes in lit windows
- **4.4**: buy property for hourly income, Wally's phone (map with waypoints, contacts, camera/photo mode, property, stats) and three save slots
- **4.3**: rampages, rival superheroes (Captain Clyde and the Tartan Avenger), the polis helicopter with a searchlight, and roadblocks
- **4.2**: big frame rate boost: GPU particles, merged cars with distance detail levels, batched Nessie/pickups/specs/litter, adaptive resolution and lighter phone settings
- **4.1**: higher-quality Wally (knitted suit, better skin, hair, eyes, moustache, cape lining, buckle), support for your own rigged glTF model at models/wally.glb, and a Scottish patter generator
- **4.0**: FPS counter, bullet casings and muzzle smoke, explosion shockwaves and scorch marks, a rainbow after rain, shooting stars, smoking damaged cars, rain splashes, dust, a low-health effect and contact shadows under cars; fixed explosions killing Wally from anywhere when on foot
- **3.9**: sun shafts and lens flare, smoother edges, headlight beams, bullet holes and sparks, tyre smoke, exhaust, crash sparks and blowing litter
- **3.8**: fixed controllers (e.g. Nacon MG-X Pro) firing on their own and cars not driving forward; stuck controls are ignored; live controller readings
- **3.7**: full game controller support (Bluetooth phone controllers too), controller menus, a button setup screen, hidden touch buttons while on a controller, and rumble
- **3.6**: two new motors: the Steel Wedge (a stainless electric pickup) and the Wee Trike (a three-wheeled van that tips over in tight corners)
- **3.5**: Nessie follows Wally everywhere, the Highland Rifle is Wally's default weapon, and loads more Scottish patter (including Wally-and-Nessie chats)
- **3.4**: the Loch Ness Monster wriggles about outside Wally's flat and says "Och aye the noo!"
- **3.3**: smaller touch buttons, and a camera joystick beside them instead of dragging on the screen to look
- **3.2**: loads more funny dialogue, phone calls from the cast, pavement chats, and Wally comments on much more
- **3.1**: fixed the radio going silent after changing vehicles
- **3.0**: 10 new weapons (including a Flamethrower), realistic firing sounds for every weapon, twice as many pickups, 3 new radio stations and 18 songs
- **2.9**: 5 new missions, GPS routes for every mission, full Pamazon van lettering, landscape only on phones
- **2.8**: run-over sounds: a thud, a cartoon yelp, a Scottish cry, a bump on landing, and shouting witnesses
- **2.7**: fixed a graphics memory leak that could crash phones after long sessions; the game now saves and offers a reload if the graphics ever give out
- **2.6**: the polis climb out and arrest Wally (with a GETTING NICKED bar you can run from, and being dragged out of a stopped car); rebuilt, more realistic cars with wheel arches, pillars, window surrounds, alloys, headlights, grilles and mirrors
- **2.5**: labelled radar icons for home (H), Granda's Armoury (A), the next mission (M), Wally Wash (W), Infirmary (+) and Polis (P); set the GPS to any of them with G, the GPS button or by tapping the map
- **2.4**: spoken dialogue for missions, pedestrians, drivers, polis, the radio DJ and Wally (VOICES toggle), lots more Scottish patter, the full WALLY MAN badge on his chest, and clear cab glass on vans
- **2.3**: three new missions (Mammy's Birthday, The Haggis Heist, Battle of Hero Square), Granda's Armoury shop, Wally Cabs taxi job, ice cream van job, 6 stunt ramps with slow-mo, a wardrobe with 6 outfits, and seagulls
- **2.2**: cache-proof loading: the page checks the live version and loads every file stamped with it, so updates show up straight away
- **2.1**: go inside Wally's Flat; sleep in the bed to save; quieter rain; 130 weapon pickups and 45 ammo crates; speed blur, lamp light pools, car light glows, skid marks, tyre smoke, muzzle flashes, raindrops on the lens
- **2.0**: weapons and ammo crates hidden up the (now wider) alleyways and shown as gold squares on the radar; all car windows are clear see-through glass
- **1.9**: Wally rebuilt as one skinned mesh with weight maps; eyes, eyebrows, nose and mouth; detailed cars with interiors and drivers; honking, shouting and arguing drivers; lamp posts that get knocked over; 10 new weapons and ammo crates
- **1.8**: a UFO intro: a flying saucer beams Wally down outside his flat at the start of the game (skippable)
- **1.7**: the touch PUNCH/FIRE button moves next to the red Q (Wally Power) button
- **1.6**: the touch PUNCH/FIRE button sits beside the movement stick, so the left thumb fires while the right thumb aims
- **1.5**: touch aiming: hold AIM or FIRE and drag to move the aim, plus a soft lock-on to the nearest target (red crosshair)
- **1.4**: cars are solid, so Wally and pedestrians can't walk through them, and you can stand on car roofs
- **1.3**: carjacking (open the door, drag the driver out, punch them, drive off), opening driver's doors, and weather: Braw, Dreich, Pishin' doon, Blawin' a hoolie (thunder and lightning), the Haar and snow, with wet, slippy roads; graphics now default to High on every device
- **1.2**: real hands with fingers, random weapon pickups (Golf Club, Wally Blaster, Scatter Blaster, Neep Grenades), engine sounds from nearby traffic, and more graphical detail (surface relief, contact shadows, awnings, fuller trees, manholes, clouds, rippling sea, colour grade)
- **1.1**: Pamazon "Special Delivery" first mission with a GPS route on the radar, the cape no longer clips through the suit, the touch stick sits beside the map, ENTER/LEAVE button, and version numbers
- **1.0**: first release

## Code layout

- `js/main.js`: renderer, sky and lighting, camera, input, police, pickups, HUD, radar, missions glue and the game loop
- `js/city.js`: city generation (merged geometry, instanced street furniture), colliders and the road graph
- `js/humans.js`: the jointed human rig, Wally Man, and the walk, run, fly and drive animations
- `js/vehicles.js`: car models, drift physics, traffic AI and police pursuit AI
- `js/peds.js`: pedestrians and foot cops
- `js/player.js`: Wally's controls, combat and powers
- `js/voice.js`: spoken dialogue (browser speech, a Scottish voice where the device has one) and Wally's quips
- `js/weapons.js`: weapon stats and models
- `js/content.js`: side jobs (taxi, ice cream), Granda's Armoury, stunt ramps and seagulls
- `js/flat.js`: the inside of Wally's Flat and its bed save point
- `js/ufo.js`: the flying saucer from the intro
- `js/weather.js`: weather states, rain and snow particles, lightning
- `js/missions.js`: the story missions
- `js/audio.js`: synthesised sound effects and generative radio
- `js/textures.js`: procedural canvas textures
- `js/version.js`: the version number and changelog
