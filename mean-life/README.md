# Mean Life

An original first-person sci-fi shooter that runs in the browser. The full story, ten chapters, is playable now.

You are Douglas, a maintenance tech at Halvorsen Deep Station.

1. **Resonance** (Level -4): you start the morning's resonance test, and the array tears a rift open. Creatures pour through, the lights go red, and you have to fight your way to the freight lift.
2. **Undertow** (Level -3): the freight lift's cable snaps and drops you into water reclamation, where the power is out. You cross toxic coolant channels on catwalks, get past security turrets and Bloaters, and throw two breakers. That brings the lights back and runs the service elevator.
3. **Containment** (Level -1): the rift has followed you up and is tearing open in the central atrium, spitting out creatures. Destroy the three crystal anchors that hold it open (in the atrium, the armoury and cold storage) to collapse it, then fight through to Dr. Okafor's lab and meet her in person.
4. **Oversight** (Level 0): Dr. Okafor travels with you now. Cross the administration concourse (with a huge window onto the deep ocean), find the director's keycard and his log about test seven, then defend Okafor at the moon-pool dock while she prepares the surface shuttle.
5. **Breakwater** (the surface platform): the shuttle surfaces at night in a storm. Cross the rain-lashed decks to the radio room and call for a rescue helicopter, then hold the helipad against the leviathan that followed you up from the deep. Throw explosive barrels into its open jaws with the G-TETHER until it sinks.
6. **Landfall** (the mainland coast): the helicopter crashes in a forest clearing at dawn, and the rift has followed you to the surface, hanging over the Halvorsen relay station. Carry three power cells into the relay tower's sockets with the G-TETHER, then hold off the creatures while Dr. Okafor overloads the tower. The rift collapses, but one small tear stays open.
7. **Threshold** (the other side): Douglas steps through the last tear into the world beyond the rift: floating islands over a bottomless abyss, under an alien sky with a ringed giant planet. Jump pads throw you across the gaps. Break the crystal anchors shielding each of the three resonance hearts, blow the hearts apart with explosive spore pods and gunfire, then race back to the tear before it closes.
8. **Whiteout** (Halvard Peak Observatory): the trail leads north to a mountain observatory at night, in a blizzard. Director Marsh has turned its radio dish on the rift to tear it open again. Fight up the mountain road, keeping warm by the fires (the cold frosts your view and wears you down), melt the frozen gate with a fuel drum, and get past Marsh's cloaked stalkers (only your torch shows them clearly) and his turrets. Then destroy the three capacitor banks feeding the dish, and watch it topple off the mountain.
9. **Downpour** (the city of Kelburgh): Marsh's snowcat came down off the mountain into the city, and the rift now hangs over Halvorsen Tower, the company's headquarters. Fight along Argyle Row at night in the rain, past neon shopfronts and a police barricade, round through a flooded underpass, and into Tower Square. Plug Dr. Okafor's uplink into the security kiosk and hold the square while she cracks the tower's lockdown, dodging the lightning the spire throws at you.
10. **Apex** (Halvorsen Tower): through the marble lobby and the server hall, find the executive keycard and ride the lift to the roof, two hundred metres up. Marsh waits on the roof under the open rift, inside a shield fed by crystal anchors. Break the anchors, hurt him, then do it again while the rift throws lightning, and watch the rift collapse as the storm clears at dawn.

The story plays in order: a new game always starts at Chapter 1, and finishing a chapter unlocks the next one, carrying your weapons, ammo and health over. Your progress is saved in the browser, so the title screen offers **Continue** to pick up at the furthest chapter you reached (or **New game** to start again). For testing, `?ch=N&dev=1` opens any chapter directly with a standard loadout.

Open `mean-life/index.html` from any web server (GitHub Pages works). Nothing needs installing: Three.js is bundled in `lib/`, and every texture, model and sound is generated in code.

## Multiplayer

Press **MULTIPLAYER** on the title screen (or open `?mp=1`) for 6 v 6 matches on one of four maps, a 16-player battle royale on a fifth, or a co-op alien invasion on a sixth. Each map has an orange base in the west and a blue base in the east, and is the same on both sides.

- **Game modes** (picked when you host):
  - **Team Deathmatch:** kills score; first team to 25, 50 or 75 wins.
  - **Capture the Flag:** each base has a flag on a glowing stand with a beam of light over it. Run over the other team's flag to pick it up and bring it to your own flag's stand to score (your flag has to be at home). Get killed, or climb into a vehicle, and you drop it; touch your own dropped flag to send it home (it goes home by itself after 25 seconds). First to 3, 5 or 10 captures. Bots attack, defend and chase down carriers.
  - **Battle Royale:** everyone for themselves (up to 16, bots included), one life each, on Glen Mòr. Everyone starts by floating down on a parachute (steer it as you fall; hold crouch to drop faster) with just the wrench and the sidearm, so get to the weapons and ammo scattered all over the glen. A purple storm closes in after the first minute or so; outside the safe circle it hurts, more and more as the match goes on, and an arrow on screen points you back in. The bar shows how many are left. Last one standing wins (WINNER WINNER, HAGGIS DINNER!). If you're knocked out, you sit out the rest of the round; the next round drops everyone in again.
  - **Alien Invasion:** everyone together (with bots to help) against the aliens, on Kilbrannoch. The evening starts quietly with the townsfolk out for their messages; then a huge mothership comes over the rooftops and aliens teleport down from it in waves, zapping everyone they find. Small UFOs fly about too, shooting at you and beaming people up with their tractor beams: townsfolk, and you if you're out in the open. Anyone who gets all the way up is taken aboard and probed. Shoot a UFO while it's beaming to make it let go, or shoot it down. Your team scores for every alien zapped. Survive every wave (3, 5 or 8) with at least one of the townsfolk safe to save the town; if they're all gone, the town has fallen.
  - **King of the Hill:** a glowing ring in the middle of the map (the bunker, outdoors). A point every second while only your team is inside it; the ring turns your team's colour, and flickers while it's contested. First to 60, 120 or 180 points.
  - **Free for All:** everyone for themselves (bots included), and you come straight back when you die. First to 15, 25 or 40 kills wins.
  - **Gun Game:** everyone for themselves, all with the same gun. Every kill moves you on to the next of 12 weapons: pistol, SMG, shotgun, Photon Lance, RPG, BBQ-9000, Long Tam, Wee Bessie, haggis launcher, chainsaw, Squeaky Slugger and finally the pipe wrench. The first to get a kill with the wrench wins. Weapon pickups are switched off, and you never run out of ammo.
- **Jetpacks:** one (two, outdoors) lies around the map somewhere, spinning on a yellow pad. Walk over it to strap it on, and hold JUMP (Space, A on a controller) to fly; a fuel bar shows how long it has left (20 seconds of thrust). You lose it when you die, and its engine can be shot from behind: hit it enough and it blows up, taking you (and anyone close) with it. Landing after a jetpack flight hurts much less than a normal fall. A new one turns up a while after one's taken. Bots love them.

- **Pressure Point** (indoors): a central atrium around a glowing core, side rooms, and long corridors to the north and south.
- **Reclamation** (indoors): a treatment hall split by a channel of toxic sludge, crossed on catwalks, with pipe galleries to the north (over a sludge pit) and south.
- **Landfall Ridge** (outdoors, at dawn): a forest clearing with groves of pines to fight around, log piles and sandbags, and a road past a ruined relay hut in the middle.
- **Whiteout Yard** (outdoors, at night, in the snow): a freight yard of warehouses and shipping containers under the aurora, with a guard post in the middle.
- **Glen Mòr** (outdoors, at dawn, extra large: about twice the size of the others): a Highland glen with crofts, a distillery and its copper still, a farmhouse, dry-stone dykes, hay bales, pine woods and a crossroads. Made for battle royale (picking Battle Royale picks it), and playable in the other modes too.
- **Kilbrannoch** (outdoors, in the evening light): a wee Scottish town with a Main Street and a High Street, pavements and a zebra crossing, a square with a statue (wearing a traffic cone), a red phone box, a kirk with a steeple, cottages, and shops you can go into: Morag's Chippy, McTavish's Butchers, Bonnie Bakes, Jings Newsagents, Crivvens Hardware, Dram Fine Whisky, Och Aye Opticians, The Wee Cafe, Tartan Tat Gifts, The Thistle Bar and The Kilted Kipper. Made for Alien Invasion (picking it picks this map), and playable in the other modes too.

- **Host a game:** pick a name, a map, a kill limit (25, 50 or 75) and a time limit (5, 10 or 15 minutes), choose whether bots fill the empty places, and how good the bots are (Easy, Normal or Hard; Easy to start with). Your browser runs the match, so keep the tab open while people play.
- **Invite friends:** in a game, pause and press INVITE FRIENDS: it opens your phone's share sheet (or copies a link) that brings them straight into your game.
- **Join a game:** games being hosted are listed in the game browser, with how many people are in each. Press JOIN, or type a game's code. New players go to the team with fewer people and take a bot's place.
- **In a match:** everyone starts with the wrench, the sidearm and the SMG, and 30 rounds for each. Everything else is a pickup: weapons sit on glowing pads around the map (the best ones in the middle) and come back 30 seconds after someone takes them, and green ammo boxes are strewn everywhere, topping up every gun you carry. You respawn in your base 4 seconds after dying, and health comes back if you stay out of the fight for a few seconds. Tab (or clicking or tapping the score) shows the scoreboard (small, so you can still see round it); its CLOSE button (or a tap anywhere on it) closes it again. Teammates have their names over their heads. The first team to reach the kill limit wins, or the team ahead when time runs out. The next match starts a few seconds later.
- **Weapons to pick up:** the HAMMERHEAD RPG (rockets that blow players off their feet, and you too if you stand too close), the PHOTON LANCE (a laser rifle), the BBQ-9000 (a flamethrower), the LUMBERJACK 3000 (a chainsaw), the shotgun, and some sillier ones: the SQUEAKY SLUGGER (a rubber baseball bat that sends people flying), the RUBBER CHICKEN (it squawks), the PIE-O-MATIC (a pie in the face does little damage but covers the screen in custard for a few seconds, and blinds bots) and the PARTY CANNON (a blast of confetti). Also: the LONG TAM (a sniper rifle: right click, G, LT or SCOPE looks down its scope, zooming right in, and it hits hard from a long way off, leaving a smoke trail), WEE BESSIE (a minigun: its barrels spin up for a moment, then it pours out bullets) and the HAGGIS LAUNCHER (it lobs haggises that bounce about before they go off, and splatter everyone near them).
- **Vehicles:** every outdoor map has a jeep, a pink dream car and a tank on each side. Walk up and press E (USE on a phone) to get in: the first one in drives, the next one in mans the gun. Drive with W/S and steer with A/D (the joystick on a phone), SPACE (JUMP) honks the horn, and E gets you out. SWAP (Q on a keyboard, LB/RB on a controller) moves you between the driver's seat and the gun, if the other seat is free. The jeep has a machine gun, the pink dream car a sparkle blaster, and the tank a cannon. Run the other team over at speed for a ROADKILL. Vehicles can be shot (explosions hurt them most); when one blows up, whoever's inside goes with it, and it comes back at its base 30 seconds later. You can't get into a vehicle the other team is using. In the jeep and the dream car you can be shot; in the tank, the tank takes the hits. Vehicles slide along walls instead of snagging on them, and the tank rolls over sandbags and logs; if you do get wedged, press R (RELOAD) to get free.
- **Buildings:** on the outdoor maps you can go into buildings (Landfall Ridge: the relay hut and a log cabin on each side; Whiteout Yard: the guard post and four warehouses). Walk up to a door and press E (USE on a phone) to open or close it. From inside, E locks it (the lamp over the door turns red) and only someone inside can unlock it. Everything breaks: shoot out the windows, saw or shoot through a wall, blow holes in it with a rocket, or drive the tank through it. A locked door can be shot down too. When half a building's walls are gone, the roof falls in. Buildings are mended at the start of each match.
- **Kamikaze rockets:** on the outdoor maps, two rockets (with faces) stand somewhere on the map, in a different place each time. Get in and it blasts off; look round on the way up to pick where to go, then it tips over and dives, and you steer it (mouse, or the drag on a phone) into the other team. The blast is huge, and takes you with it. You can't get off, but you can be shot down.
- **Taunts:** bots talk rubbish, mostly in broad Scots ("Awa' an' bile yer heid!"). They gloat when they get a kill, complain when they die, and mutter to themselves now and then, in speech bubbles over their heads and in the kill feed. When a bot taunts you, it says it out loud, in a Scottish voice if your device has one (or else a British one).
- **Voice chat:** press the 🎤 button (or V on a keyboard) to turn on your microphone, on a phone or a PC, and everyone in the match can hear you. Press it again to turn it off. The first time, the browser asks to use the microphone. Voice goes over the direct (WebRTC) connections: the host passes each player's voice on to everyone else, so it needs players to be connected directly, not through the message service.
- **How it connects:** there is no game server. Games are listed through a free public MQTT message service (HiveMQ's public broker, or EMQX's or Mosquitto's if that one can't be reached). Players connect straight to the host's browser with WebRTC when their networks allow it, and through the message service when they don't (more lag, but it still works). The public service can be read by anyone, so the menu warns not to put anything private in names. For testing, `?mp=1&broker=ws://localhost:8883` uses a local broker instead, and `&nortc=1` turns off direct connections.

## Supporter pack

Cosmetics for people who support the game, sold on Ko-fi (a shop item) and unlocked with a code. **⭐ SUPPORTER PACK** on the title screen and in the multiplayer menu opens the wardrobe. Anyone can try everything on in the turning preview, and supporters pick their look there (saved on the device):

- **Hats:** Tam o' Shanter, See You Jimmy (tartan tam and ginger hair), a traffic cone, a crown and a Viking helmet.
- **Suits:** Royal Stewart tartan, Black Watch tartan and gold. Armour keeps its team colour.
- **Weapon finishes:** gold, tartan and neon, on your own guns (story and multiplayer) and on the gun other players see you hold.
- In multiplayer your **name is gold with a ⭐**, over your head and on the scoreboard, and everyone sees your hat and suit.

**Selling it:** make a Ko-fi shop item (the button opens `SHOP_URL` in `js/supporters.js`; `PRICE` there is the price shown on the button). Put the unlock code, or better the unlock link `https://dug-t.github.io/Dug-T/mean-life/?code=CODE`, in the message Ko-fi gives buyers. Opening the link unlocks the pack and opens the wardrobe. `mean-life/tools/supporter-code.sh` makes a new code and prints its link and its hash. Add the hash to `CODES` in `js/supporters.js` and the code works. Only hashes are kept in the game's files, never the codes. Take a hash out to stop its code working for new unlocks (anyone already unlocked keeps the pack). There's no server, so a determined player could unlock it without paying, or share the code; it's cosmetic only, so that's no great loss. Change the code now and then if it gets passed around. The pack isn't shown on CrazyGames, which doesn't allow selling things outside the site.

## On CrazyGames

The same game can go on [CrazyGames](https://www.crazygames.com), which shows ads in it and shares the money from them. Run `mean-life/tools/crazygames-build.sh` to make `mean-life-crazygames.zip`, and upload that on the CrazyGames developer portal. On the site:

- The game tells CrazyGames when it's loading and when you're playing, and uses the site's mute.
- **Break ads** show at natural pauses: retrying after a death, between chapters, leaving a match and between multiplayer matches. There's never more than one every 2½ minutes, and none in the first minute. The game is muted while one plays.
- **Reward ad:** in the story, when you die, *Watch an ad · carry on from here* brings you back where you fell with full health (not after a fall).
- Wins and finished chapters set off the site's little celebration (happy time).
- **INVITE FRIENDS** in a multiplayer game makes a CrazyGames link; a friend who opens it goes straight into your game.
- There's no tip jar, no share-the-website or install button, and no full screen toggle (the site has its own). Gore starts off, even for adults; switch it on in the pause menu.

To try it without uploading, open the game with `?portal=crazygames` (it stays on for that tab). Off the site the SDK doesn't load, so there are no ads, but nothing breaks.

## Controls

| Desktop | Action |
| --- | --- |
| WASD / arrows | move |
| Mouse | look; left click to fire |
| Space / Ctrl or C | jump / crouch |
| Shift | sprint |
| E | use (console, keycard door), or read a note lying on the floor |
| R | reload |
| F | flashlight |
| E, right click or G | G-TETHER: grab / drop a crate or barrel, or pull in a pickup (E brings out the G-TETHER by itself) |
| 1 2 3 4 5, mouse wheel, Q | switch weapon / last weapon (pressing a number again cycles weapons that share it) |
| V | multiplayer: microphone on / off |
| E / W S A D / SPACE / R | multiplayer: get in or out of a vehicle / drive and steer / horn / get a stuck vehicle free |
| Esc | pause (sensitivity and volume settings) |

On phones and tablets: a joystick on the left to move, drag on the right to look, plus buttons for fire, jump, duck, use, reload, swap and torch. A GRAB button appears once you have the G-TETHER.

**Game controllers** (the Nacon MG-X Pro, Xbox and PlayStation pads, and any other controller the browser sees): connect it (Bluetooth or USB) and press any button. The touch buttons hide while you play with it, prompts show its buttons, and it rumbles with shots, hits and explosions. Its layout is shown on the title and pause screens.

| Controller | Action |
| --- | --- |
| Right stick | look (its own "Controller look sensitivity" in the pause menu; raise "Controller stick dead zone" if a stick drifts) |
| Right stick | look (its own "Controller look sensitivity" in the pause menu) |
| RT / LT | fire / G-TETHER grab and drop |
| A / B | jump / crouch (on or off) |
| X / Y | reload (or free a stuck vehicle) / use: doors, vehicles, notes, getting out of a vehicle |
| LB / RB, d-pad left / right | previous / next weapon |
| D-pad up / down | flashlight / last weapon |
| Menu / View | pause / multiplayer scores (while held) |
| In a vehicle | left stick, or RT to go and LT to brake and reverse; A honks |
| In menus | d-pad or left stick to move, A to press (left / right changes a slider or a list), B to go back |

## What's in the game

- **Chapter 1 map:** locker room → corridor → Test Chamber C (the resonance array) → security office → storage hall → Research Lab B → freight lift.
- **Chapter 2 map:** wrecked lift shaft → maintenance corridor and office → pump hall (sludge channel and catwalks) → control offices and breaker station B → generator room (breaker station A, turrets) → service elevator.
- **Chapter 3 map:** service elevator → decontamination corridor → specimen storage (north) and break room (south) → central atrium (the rift) → security armoury (north) and cold storage (south) → sealed east hall → Dr. Okafor's lab.
- **Chapter 4 map:** arrival lift → security checkpoint (turret) and maintenance closet → admin concourse (ocean window) → director's suite (keycard, log terminal) → dock hall → shuttle bay (moon pool, launch console, shuttle).
- **Chapter 5 map:** surfacing dock (shuttle in the moon pool) → deck A (containers, crane) → comms room (radio) → walkway gate → helipad (barrel store, Okafor's shelter). Outdoors, with open sky.
- **Chapter 6 map:** crash clearing (burning helicopter) → forest track → coast road (stalled truck, power cell #1) → relay compound: generator shed (cell #2), the north-east corner (cell #3, guarded by crystals), the relay tower and its three sockets, and the control bunker.
- **Chapter 7 map:** arrival island (the standing stones and the tear) → rock bridge → central island → jump pads to the north and east islands, and a rock bridge to the south island, each with a resonance heart. Falling off an edge drops you back on solid ground with some damage.
- **Chapter 8 map:** landing pad → mountain road and the timber cabin (stove) → frozen compound gate (guard hut, fuel drums) → courtyard (Marsh's snowcat, a container) → the observatory: lobby, Marsh's office (terminal, keycard), east lab and machine hall → the dish platform on the edge of the drop, with its three capacitor banks.
- **Things to find:** every chapter hides three notes on the floor (they glow softly): staff memos, logs, warnings and complaints, telling more of the story (and of Gary from Facilities). Press E to read one; the game waits while you do. The end-of-chapter screen counts how many you found. In the station, wall screens run the news ticker and the PA makes announcements, and Douglas has something to say about most things, including standing around doing nothing.
- **Weapons:** pipe wrench (melee), P-9 sidearm (12-round magazine), Breacher 12G shotgun (9 pellets, loads one shell at a time), K-7 SMG (fully automatic, 30-round magazine, found in Chapter 2).
- **G-TETHER field manipulator** (slot 5): found on a display plinth in Chapter 1's Research Lab B, and kept for the rest of the game.
  - Right click (or G, or the GRAB button) picks up a loose crate or barrel and holds it floating in front of you; from further away it pulls the object towards you. Press again to drop it.
  - Like in Half-Life 2, you can also just press USE (E, or the USE button) while looking at a crate or barrel close by: the G-TETHER comes out by itself and picks it up. Press USE again to let go.
  - Every crate can be picked up, big ones included (they are heavier, and hit harder when thrown). Grabbing at a medkit, armour or ammo pulls it in to you.
  - Left click launches what you're holding, or punts anything in front of you (crates, barrels, even creatures).
  - Thrown crates hurt creatures, and thrown barrels explode when they hit something hard. Explosions knock loose props around.
- **Enemies:**
  - **Gnashers:** fast, low creatures that leap at you and bite.
  - **Wardens:** tall bipeds that charge up and throw plasma bolts, and claw you up close. Headshots do double damage.
  - **Bloaters** (Chapter 2): floating sacs that drift towards you, swell up and burst in a toxic blast. If you shoot one first, the blast can hurt the creatures around it.
  - **Rift anchors** (Chapter 3): crystal pylons that hold the rift open. They don't move, but they throw purple energy orbs at anyone nearby, and the rift keeps sending creatures through until all three are destroyed.
  - **The leviathan** (Chapter 5): a huge sea creature that rises beside the helipad. It slams tentacles onto the deck (a red ring shows where, so move!), spits acid orbs, and roars with its jaws wide open. That's your chance to throw a barrel down its throat. Bullets barely scratch it.
  - **Security turrets** (Chapter 2): they sweep the room, lock on with a red laser and fire in bursts. Moving or crouching makes them miss more often.
- **Pickups:** health, armor, pistol rounds, shells, SMG rounds, and the security keycard.
- **Phones and tablets:** tapping START switches to true full screen and locks to landscape, where the browser allows it. In landscape the title reads MEAN LIFE on one line. On iPhone, Safari can't go full screen from a web page, so use Share → Add to Home Screen and play from the icon. You can also toggle full screen from the pause menu on any device.
- **Inside Facebook (and Instagram):** their in-app browsers can't go full screen or turn to landscape, and the Facebook app on iPhone stays upright. So whenever a phone is held upright, the game draws itself turned sideways, controls included: just turn the phone and play in landscape. The title screen also suggests ⋯ → Open in browser for true full screen. You can switch this off in the pause menu ("Landscape when phone is upright").
- **Minimap:** a round radar in the top-left corner that turns with you (forward is always up, with north marked on the rim). In the story it fills in as you explore, showing doors (green open, red locked), pickups you've seen and creatures that are awake or close by. In multiplayer it shows the whole map, your team-mates in green, vehicles, and foes for a couple of seconds after they fire. Turn it off in the pause menu.
- **Title music:** a daft oom-pah tune plays on the title screen (tuba, kazoo, xylophone, slide whistle, a clown horn and a boing), synthesised live like every other sound. It starts on your first click or key press (browsers don't allow sound before that), stops when the game starts, and the 🎵 Music button under the menu turns it off.
- **Graphics:**
  - High quality (the default on every device) adds bloom around bright lights, soft beams of light under the lamps, floating dust, colour grading, a vignette, film grain and a red edge when you're hurt.
  - Weapons and creatures use shiny, reflective materials with procedural skin and grip textures. You can see Douglas's gloved hands and sleeves, spent casings fly out when you fire, and the SMG has a live ammo counter.
  - High also adds flashlight shadows, bumpy wall and floor surfaces and glossy floors that reflect the lights. Every level has soft shading where walls meet floors and ceilings, and the lens picks up smudges around bright lights.
  - Explosions burst into a boiling fireball that burns white-hot at its heart and cools to deep red as it swells. On High, creatures' eyes glow in the dark (and go out when they die), and fresh bullet holes glow hot for a moment.
  - Creatures cast a soft shadow on the floor under them. On High, they also have a thin edge of cool light round their outlines, so they stand out in dark corridors, and the brightest lights (neon, street lamps, the sun) throw thin blue-white streaks across the lens.
  - Chapter 5 is outdoors: a moving storm sky, a rolling ocean with foam and glints, rain streaks and splashes, lightning that lights up the clouds and sea (thunder follows a moment later), wet reflective decks, and a rescue helicopter with a searchlight.
  - Chapter 6 is a dawn forest: a low sun in a warm cloudy sky, light shafts streaming from the sun (and from the rift as it collapses), thousands of grass blades swaying in the wind, pine forests, boulders, drifting ground mist, a burning wreck, and a swirling rift vortex in the clouds with lightning arcing down to the relay tower.
  - Light shafts also pour out of the rift in Chapter 3 and the lightning in Chapter 5.
  - Chapter 7 is an alien world: a sky of nebulae, stars and auroras with a ringed giant planet, rock cliffs and hanging spires under every island, far-off islands drifting in the void, glowing grass and lantern plants, crystal spires, drifting spores, throbbing resonance hearts with energy shields, and a sky that turns red as the world collapses.
  - Chapter 9 is a city at night in the rain: tenement and office fronts with lit windows, glowing shopfronts and neon signs whose colours stream across the wet road, sodium street lamps, a police car's flashing lights, steam from the drains, and Halvorsen Tower's glass front rising into the clouds with a giant screen Marsh takes over.
  - Chapter 10 ends on the tower's roof, with the whole city lit up far below, other towers standing out of the haze, the rift overhead, and a dawn that breaks when it closes.
  - Raindrops run down the lens when you're out in the rain (Chapters 5, 9 and 10).
  - Ambient occlusion on High: corners, the foot of every wall and the ground under props and creatures get soft contact shadows. If the game is running slowly it turns this off by itself.
  - Phones get edge smoothing (anti-aliasing), so lines don't look jagged.
  - On High, moving fast (sprinting, a jetpack, a vehicle, a long fall) streaks the edges of the view. Nearly dead, the view closes in, drains of colour and pulses red with your heartbeat (you hear it too). A blast close by leaves you concussed for a few seconds: a doubled, washed-out, swimming view and a ringing in your ears.
  - Every shot lights up the room round you for an instant (orange, or blue for the Photon Lance). The torch's beam shows as light caught in drifting dust. Pickups glow on the floor in their own colour (green health, blue armour, gold ammo), and weapons have a faint column of light over them.
  - Lens flares: looking towards the sun (or another strong light) throws coloured ghosts and a halo across the lens. They fade when the light is blocked.
  - Switch to Low in the pause menu if the game runs slowly (High is the default everywhere, including phones). An FPS counter in the top-right corner always shows how fast the game is running.
- **Difficulty:**
  - Pick Easy (the default), Normal or Hard on the title screen, or change it any time in the pause menu.
  - Easy: you take about a third of the damage, creatures are weaker and there are fewer of them, medkits heal more, you heal back to full a few seconds after the fighting stops, and twice per checkpoint a hit that would kill you leaves you on 1 health instead.
  - Normal and Hard add extra creatures to Chapter 1's breach and heal you less.
- **Spoken dialogue:**
  - Dr. Okafor (over the radio, with a crackle of static), the station intercom and Douglas are voiced with your browser's built-in text-to-speech. Each character has their own voice, pitch and pace.
  - Subtitles stay up until each line finishes, and urgent lines cut in.
  - Douglas also reacts out loud: the first time he sees each creature, when he's badly hurt, when a gun runs dry and when he picks up a new weapon.
  - Press **Test voices** on the title screen to check that speech works on your device.
  - You can turn voices off in the pause menu. Which voices you hear depends on the voices installed on your device, and browsers without text-to-speech just show subtitles.
- **Age check and gore:** the first time the game is opened it asks for your date of birth (only the answer, 18+ or not, is kept on the device). For players 18 or over, a shotgun blast or a chainsaw can take off a head, an arm or a leg: it flies off and tumbles, the stump bleeds and the blood pools. A killing blow to the head or a limb takes it off, and a big enough blast can take a warden's arm off while it's still fighting. Turn gore off in the pause menu ("Gore"). Under 18 plays with gore off.
- **Hit boxes:** shots are tested against a box on each part of the body (head, chest, arms, thighs, shins), which moves with the part as it walks, crouches and leans, and round parts are tested as round. Headshots do double damage.
- **Hazards:** toxic sludge burns you while you stand in it. You can walk up onto catwalks and low ledges.
- **Explosive barrels** that set each other off, with a fireball, shockwave ring, flying debris, embers and a column of smoke.
- **Scripted events:** the array failing, the lights turning red, alarms, enemies arriving through the rift, an ambush when you pick up the keycard, and a lift ride out.
- **Checkpoints:** when you die you go back to the last checkpoint, and the world is restored to how it was then.
- **Systems:** creatures find their way to you with a flow-field pathfinder, open doors, and are alerted by gunfire. There's also a flashlight, damage-direction indicators, hit markers, and a stats screen at the end.

## Version history

The version is shown on the title screen and in the pause menu (`VERSION` in `js/main.js`). Each new change goes up by 0.1.

- **1.7**: vehicles. Every multiplayer map has a jeep, a pink dream car and a tank on each side, each with a driver and a gunner (a machine gun, a sparkle blaster and a cannon). Run people over, blow vehicles up, and ride the kamikaze rockets that turn up around the map: up into the sky, then steer it down onto the other team. Also fixes joining a game: you now wait at your own base until the host spawns you, instead of watching a death camera sink into the floor.
- **1.8**: loads reliably in Facebook's and Instagram's in-app browsers and on slow connections. Each release's files are fetched under their own tag, so a browser that caches hard can no longer mix old and new files (which left START dead and stopped landscape). The title turns to landscape straight away, shows "Loading the game… %" until it's ready, and offers TAP TO RETRY if loading fails. The fonts no longer hold the game up.
- **1.9**: vehicles and kamikaze rockets are on the outdoor maps only (Landfall Ridge and Whiteout Yard). The indoor maps are back to how they were before 1.7.
- **2.0**: buildings you can go into on the outdoor maps: Landfall Ridge's relay hut and a log cabin on each side, and Whiteout Yard's guard post and four warehouses. Anyone can open or close a door, but only someone inside can lock it. Walls, windows and doors can be shot, sawn, rammed or blown apart into tumbling chunks, so a locked door is never safe for long, and when half a building's walls are gone its roof falls in. Bots open doors and come in after you.
- **2.1**: vehicles no longer get stuck. They collide with walls, props and each other by their real shape and slide along what they hit, can't turn into a wall, ignore thin poles, and climb low kerbs (the tank rolls over sandbags and logs); a wider alley in Whiteout Yard; and if you're ever wedged, R (RELOAD) frees you. In test drives vehicles covered 30 to 40% more ground and stalled far less. New looks: vehicles rock on their springs, kick up snow, dust or grit and leave tyre and track marks, have headlights on Whiteout Yard, smoke when damaged and burn when nearly dead, and leave a burning wreck when they blow up. The view widens with speed, bullets leave holes in buildings, and rockets scorch the ground.
- **2.2**: smaller touch buttons on phones and tablets, so more of the screen is the game. FIRE keeps its size; the other buttons are about a third the size, fainter, and grouped around it (each still has a slightly larger target than it looks). The pause and microphone buttons are smaller too.
- **2.3**: hit boxes that match the bodies. Shots used to be tested against two big boxes around each soldier and creature, so some hits on a crouching player's head or a gnasher's snout didn't count, and some misses did. Now each part of the body has its own box that moves with it (heads and round bodies are tested as round): in testing, 98 to 100% of shots that touch a body now count (up from 76 to 95%), shots that miss count far less often, and crouching players' heads score as headshots (40% before, 90% now). Gnashers have a head to aim at. Plus gore: the shotgun and the chainsaw take off heads, arms and legs (soldiers, bots, wardens and gnashers), behind a new age check on first launch; under 18 plays without gore, and adults can turn it off in the pause menu.
- **2.5**: controller fixes. The right stick turns more slowly (about 85 degrees a second at full tilt, with finer control for small pushes) and has its own sensitivity slider in the pause menu. Controllers that report their triggers in Android's own layout no longer fire by themselves: each trigger and button is measured from its own resting position and only counts once it has been seen released, and the d-pad works in that layout too. Phone parts that pretend to be controllers (fingerprint readers) are ignored, and the pause menu shows what the game reads from the controller.
- **2.6**: no more controller drift. Each stick learns where its own centre is while it rests, so a worn stick that doesn't spring back to the middle no longer turns or walks you on its own, and the pause menu has a "Controller stick dead zone" slider for sticks that drift a lot. New visuals: wind-blown grass and pollen drifting in the sunlight on Landfall Ridge, glittering snow, footprints and breath you can see in the cold on Whiteout Yard, blood and goo spattered on walls behind whatever you shoot, and the game blurs behind the pause menu.
- **2.7**: the bots aren't so good any more. The host now picks how good they are: on Easy (the default) they take longer to react and to turn towards you, miss far more often, hit for less, see less far, fire more slowly and move a little slower; Normal is in between; Hard is how they used to be. New visuals: bright tracers race from your gun to where the bullets land, the barrel smokes after a long burst, chips fly off walls when you shoot them, and you leave boot prints in the dirt on Landfall Ridge.
- **2.8**: more visuals on the outdoor maps. On Landfall Ridge the shadows of clouds drift slowly across the ground, the trees and everything else, leaves tumble down from the pines, and the grass bends and flattens under anyone walking through it. On Whiteout Yard snow has settled on the tops of containers, crates, barriers and vehicles.
- **2.9**: fights are quicker. In multiplayer your shots do their full damage (they did 60%), and a headshot does three and a half times as much (it was twice): two pistol rounds or three SMG rounds to the head now drop a player or bot, where it took six and nine. Creatures in the story take three times the damage to the head (was twice). The bots have gone Scottish: new names (Wee Jimmy, Big Tam, Morag...) and a pile of new lines when they kill you, die, respawn, get pied or stand about. New visuals: players have a soft glow of their team's colour round their edges, flash red when you hit them, and a headshot leaves a puff of red mist.
- **3.0**: sharing. Links to the game now show a proper preview card (a picture from the game, a title and what it is) on Facebook, Messenger, WhatsApp, X and Discord, instead of a bare link. A SHARE WITH FRIENDS button on the title screen and an INVITE FRIENDS button in the pause menu open your phone's share sheet (or copy the link); in a multiplayer game the invite link takes your friends straight into your game, on your map. New visuals: explosions throw real chunks of debris that tumble, bounce and trail smoke; bullets kick up snow or dirt when they hit the ground outdoors; and Landfall Ridge has puddles that reflect the dawn sky, ripple in the wind and catch the sun.
- **3.1**: Mean Life is an app. A GET THE APP button on the title screen installs it on your phone (or computer) with its own icon; it then opens full screen like any other app and the story can be played offline. Where the browser can't install it by itself (iPhone Safari, for one), the button shows the two or three taps that add it to the home screen. New visuals: the lamp posts on the outdoor maps throw cones of light (glowing in the falling snow at night) and pools of light on the ground, and flocks of birds wheel over Landfall Ridge.
- **3.3**: new multiplayer game modes: Capture the Flag and King of the Hill, alongside Team Deathmatch (pick one when you host; the game list shows each game's mode). And jetpacks: one turns up at a random spot on the map; put it on and hold jump to fly until the fuel runs out, but if someone shoots its engine it explodes. Graphics: waving team flags with light beams over them, a glowing hill ring that takes the holding team's colour with sparks rising round it, fireworks over your base when you capture, jet flames and smoke trails, and a jetpack pickup on a spinning pad.
- **3.4**: Battle Royale: everyone for themselves, one life each, parachuting into a new extra large outdoor map, Glen Mòr, with a storm that closes in. Three new weapons: the LONG TAM sniper rifle (with a zoom scope), WEE BESSIE the minigun and the HAGGIS LAUNCHER. A smaller scoreboard and score bar. Graphics: the storm wall, striped parachutes, sniper smoke trails, the scope view and a spinning minigun.
- **3.5**: Chapter 7 fix: two crystal spires stood right in front of the jump pad on the north island, blocking the jump back to the middle after destroying the last heart. Crystal spires now keep clear of every jump pad and the path it throws you along.
- **3.6**: Alien Invasion: a new co-op mode on a new map, the wee Scottish town of Kilbrannoch with its shops, roads and townsfolk. A mothership arrives and beams aliens down in waves; UFOs shoot and abduct townsfolk and players, who get probed aboard. Protect the town. New: the alien zapper, alien players and bots, the mothership and UFOs, townsfolk, and sandstone and harled buildings with shop signs and awnings.
- **3.7**: A new link preview picture for Facebook and other sites: the alien mothership and a UFO over Kilbrannoch, with every mode listed (story, team battles, capture the flag, battle royale and the new Alien Invasion) and small pictures of the story, battle royale and team battles. The preview's description lists the new modes too.
- **3.8**: Faster graphics on Kilbrannoch (Alien Invasion) and the other outdoor maps. Kilbrannoch had 29 lamps each lighting every pixel (12 street lamps and a light in every house), which made the frame rate dip. Now a few real lights follow you round the lamps nearest you and fade across as you move, so it looks the same but runs about twice as fast. Houses whose roofs come down no longer cause a stutter. Everywhere: the torch's shadows are only drawn while the torch is on.
- **3.9**: Ready for CrazyGames. A build script makes a zip to upload there. On the site the game uses the CrazyGames SDK: it reports loading and play, shows break ads at natural pauses (no more than one every 2½ minutes), offers a reward ad to carry on from where you died in the story, celebrates wins, and makes CrazyGames invite links for multiplayer. The tip jar, share and install buttons are left out there. Nothing changes on GitHub Pages.
- **4.0**: The supporter pack: hats (Tam o' Shanter, See You Jimmy, traffic cone, crown, Viking helmet), tartan and gold suits, gold, tartan and neon weapon finishes, and a gold name with a star in multiplayer, where everyone sees your look. Sold on Ko-fi and unlocked with a code or an unlock link, from a wardrobe with a turning 3D preview where anyone can try things on.
- **4.1**: On phones held upright (where the game is drawn sideways, as in Facebook's app), menus scroll with a swipe in the game's own up and down instead of a sideways swipe that Facebook took as "swipe the page away". The supporter pack screen was the one this broke; its preview is also smaller there.
- **4.2**: Two new chapters finish the story: Chapter 9, Downpour (a rainy neon city at night), and Chapter 10, Apex (Halvorsen Tower and a boss fight with Marsh on its roof). Graphics: ambient occlusion (soft contact shadows; it switches itself off if the game runs slowly), edge smoothing on phones, raindrops running down the lens in the rain, and wetter, shinier floors where it's raining.
- **4.3**: Two new multiplayer modes: Free for All and Gun Game (a new weapon with every kill, ending on the pipe wrench). New screen effects on High: speed streaks when you move fast, a heartbeat that closes the view in when you're nearly dead, and concussion after a blast close by.
- **4.7**: Fix for parts of the picture going black on some computers and the Xbox (Edge), where the graphics run on Direct3D. With ambient occlusion on, the scene is no longer drawn multisampled, as copying its depth out failed on some graphics drivers; edge smoothing does the anti-aliasing instead. The game also checks a few seconds into play that ambient occlusion really works, and switches it off for good if it comes out black. And a broken pixel can no longer be smeared by the bloom into a black patch.
- **4.6**: More graphics: soft shadows under creatures, and on High a rim of light round their outlines and lens streaks from bright lights.
- **4.5**: Funny music on the title screen (it can be turned off with the 🎵 Music button). Explosions have a new noise-shaped fireball; on High, creatures' eyes glow and fresh bullet holes glow hot.
- **4.4**: A minimap in the top-left corner (story and multiplayer; it can be turned off in the pause menu). Graphics on High: muzzle flashes light up the room, the torch beam shows in the air, and pickups glow on the floor (weapons with a column of light).
- **3.2**: in a vehicle the SWAP button (Q, or LB/RB on a controller) now moves you between the driver's seat and the gun instead of changing weapons. The kamikaze rocket no longer blows up a couple of seconds after it tips over: it used to hit the invisible walls that keep players inside the map, which reach high into the sky. It now tips into a gentle glide you can level off and steer for up to 25 seconds, and turns back by itself if it drifts off the edge of the map. And there's a tip jar: a TIP JAR button wanders round the top of the title screen (and sits in the pause menu), like in the other games, and opens Ko-fi.
- **2.4**: game controller support, made for the Nacon MG-X Pro and working with any pad the browser sees (Xbox layout). Move, look, fire, jump, crouch, sprint, reload, use, weapons, torch, the G-TETHER, driving (with the triggers), pause and scores; every menu can be used with the pad; the touch buttons hide while you use it; prompts show its buttons; and it rumbles.
- **1.6**: multiplayer weapons and pickups. Eight new weapons to pick up: a rocket launcher, a laser rifle, a flamethrower, a chainsaw, a rubber baseball bat, a rubber chicken, a pie launcher and a confetti cannon. Players now start with 30 rounds, and ammo boxes are strewn around every map. Bots taunt (out loud, when it's you they're taunting), and a microphone button turns on voice chat with the other players.
- **1.5**: three new multiplayer maps: Reclamation (indoors, with a sludge channel and catwalks), and two outdoor maps, Landfall Ridge (a forest at dawn) and Whiteout Yard (a snowy freight yard at night). Choose the map when you host; joining a game loads its map. The scoreboard has a CLOSE button.
- **1.4**: multiplayer. Team deathmatch, 6 v 6, on a new arena, Pressure Point. Host a game from your browser, or pick one from the list of games being hosted. Bots fill any empty places.
- **1.3**: more story and humour, and new effects. Every chapter has three notes to find and read (E), counted on the chapter's end screen. The station's PA makes (unhelpful) announcements, wall screens run the station news ticker, and Douglas has a lot more to say for himself. Explosions send a shockwave ripple across the screen, and dead creatures dissolve back into the rift.
- **1.2**: Chapter 8, *Whiteout*: a snowbound radar station in a blizzard, with frost on the lens, the cold to stay out of, stalkers that only show in torchlight, and a mast to bring down.
- **1.1**: the G-TETHER now picks up every crate, including the big ones that used to be fixed in place, and pulls pickups (medkits, armour, ammo) in to you.
- **1.0**: Chapters 1 to 7, and everything before version numbers.

## Code layout

- `index.html`: the page and its styles, plus the loader, which lists every `js/` module in `MODULES` so each loads under the live release's tag. Add new modules to that list.
- `js/main.js`: game shell shared by every chapter: game loop, player movement, pickups, doors, hazards, checkpoints, HUD and menus. It loads the chapter named by `?ch=N`.
- `js/chapters/ch1.js` to `ch10.js`: one file per chapter, holding the map layout (`layout(kit)`) and the story script (`start`, `use`, `prompt`, `zone`, `pickup`, `update`)
- `js/levelkit.js`: the level builder chapters use: `carve`, `door`, `crate`, `barrel`, `prop` (loose crate), `sludge`, `catwalk`, `light`, `sign`, `item`, `spawn`, `zone`, `building`. It turns the grid into walls, floors and ceilings. Themes listed in a chapter's `openAir` are outdoors: no ceiling, railings at the edge of the sea (or a solid tree line when the chapter's `edge` is `'forest'`), tall walls on buildings, and rock cliffs
- `js/enemies.js`: creature AI and animation, plus the plasma bolts
- `js/gravity.js`: loose props (falling, bouncing, sinking in the sea) and the G-TETHER's grab, pull, punt and launch
- `js/weapons.js`: weapon stats, firing, reloading and the on-screen weapon models
- `js/models.js`: weapon and creature models built from primitives
- `js/arsenal.js`: the models for the multiplayer pickup weapons (rocket launcher, laser, flamethrower, chainsaw, bat, rubber chicken, pie launcher, confetti cannon), held and on their pickup pads
- `js/physics.js`: box collision and ray casting
- `js/hitbox.js`: hit boxes that follow each part of a body (and the exact ray test against them)
- `js/gamepad.js`: game controllers: reading the pad, its layout, menu navigation and rumble
- `js/gore.js`: heads and limbs coming off: the flying part, the bleeding stump, the blood pools
- `js/fx.js`: particles, explosion fireballs, bullet holes, splats and flash lights
- `js/music.js`: the title-screen tune, scheduled and synthesised with WebAudio
- `js/minimap.js`: the radar in the top-left corner and its fog of war
- `js/post.js`: post-processing (bloom, lens streaks, grading, vignette, film grain, lens frost, explosion shockwaves)
- `js/mp/modes.js`: the game modes' rules and pieces: the flags, the hill, the jetpacks
- `js/mp/royale.js`: battle royale: the drop, the parachutes, the storm and the safe circle, and who's left
- `js/mp/invasion.js`: alien invasion: the townsfolk, the mothership, the waves of aliens, the UFOs and their tractor beams
- `js/mp/lightpool.js`: on the outdoor maps, a few real lights that follow the camera round the map's many lamps
- `js/portal.js`: games sites (CrazyGames): its SDK, break and reward ads, invite links; does nothing anywhere else
- `js/supporters.js`: the supporter pack: hats, suits, weapon finishes, unlock codes and the wardrobe screen
- `tools/supporter-code.sh`: makes a new supporter pack unlock code (and its link and hash)
- `tools/crazygames-build.sh`: makes the zip to upload to CrazyGames
- `js/mp/arena.js`: multiplayer: the maps, the game browser and hosting menus, the match (run by the host: health, kills, score, respawns, bots) and its HUD
- `js/mp/net.js` and `js/mp/mqtt.js`: finding games and connecting players (a small MQTT client for the public broker, WebRTC links between browsers, and voice chat over those links)
- `js/mp/outdoor.js`: the outdoor maps' sky, light, tree line, boulders, lamp posts and snow
- `js/mp/houses.js`: the buildings on the outdoor maps: walls built from pieces that break into tumbling chunks, doors you can lock from inside, and keeping all of that the same for every player
- `js/mp/vehicles.js`: the vehicles and kamikaze rockets: their models, driving, the gunners' guns, the rocket's flight, and the cameras that go with them
- `js/mp/avatar.js`: other players as you see them (team-coloured troopers, smoothed between updates) and bullet tracers
- `js/extras.js`: the notes to find in each chapter, the wall news screens, the PA announcements and Douglas's idle chatter
- `js/audio.js`: synthesised sound effects and ambient loops
- `js/voice.js`: spoken dialogue (character voice profiles on top of the Web Speech API)
- `js/textures.js`: canvas-painted textures and signs

To add a chapter, copy one of the chapter files, change its layout and story, and add it to the `CHAPTERS` list at the top of `main.js`.

© 2026 Douglas Thomson. All rights reserved.

Open the browser console and type `MEANLIFE` to inspect the live game state while testing.
