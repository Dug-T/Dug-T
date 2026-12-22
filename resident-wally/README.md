# Resident Wally

A third-person survival-horror game for the browser, starring **Wally Man**. Pip, Wally's little sidekick, has been snatched from the car on a snowy mountain pass. The tracks lead to **Grimhollow**, a village of the Hollowed, ruled from her Spire by **the Hollow Queen**.

Play it by opening `resident-wally/index.html` from any web server (GitHub Pages works). Nothing needs installing: Three.js is bundled in `lib/`, and every model, texture and sound is generated in code. The only image file is the photo of Wally on the title screen.

**Share it:** [`features.html`](features.html) shows the trailer, every feature and the controls, with share buttons; links to it and to the game show a preview picture on Facebook, TikTok and messaging apps.

**Trailer:** [`trailer.mp4`](trailer.mp4) (75 seconds), also playable from **Watch Trailer** on the title screen and in the pause menu. It was filmed in the game itself, with a synthesized soundtrack.

## The story and tasks

1. **The woods.** Wake at the crashed car. The village gate's winch has no crank: find it in the woodcutter's hut.
2. **The bell tolls.** Enter the village and survive the siege until the bell stops ringing.
3. **Old Mags.** The travelling tinker sets up her cart in the square. She buys treasure and sells ammunition, healing (herbs, bandages, tonics, medkits, adrenaline), seven extra guns, repairs and weapon upgrades.
4. **Four Sigil Masks** open the Queen's Spire. Find them in any order:
   - **Graveyard: Mask of Sorrow.** Read the epitaph and light the family's grave candles in the right order to open the crypt. The crypt also holds the Chapel Key.
   - **Mill: Mask of Toil.** The water wheel is jammed. Take the Iron Gear (and the Scattergun) from the shed, survive the Mallet Brute, and fit the gear so the wheel lifts the mill's bars.
   - **Chapel: Mask of Song.** Unlock the chapel, read the mural, then ring the three bells outside in the order it gives. The lectern also holds the Manor Key.
   - **Manor: Mask of Pride.** Unlock the courtyard gate and defeat the **Bone Baron**. Shoot his glowing heart.
5. **The altar.** Place the four masks on the altar in the square to open the Spire.
6. **The Hollow Queen.** A three-phase boss fight: shoot down her orbs, keep your distance from her slam, and aim for her heart. Then free Pip.

**Side jobs in the Lower Vale.** Once you have met Old Mags, the toll gate south of the car opens onto a second, larger map with four jobs in any order: *Voices on the Wire*, *The Pack*, *The Quarry King* and *The Last Truck*. They are listed under Jobs in the bag. When *Voices on the Wire* is done, rest in the logging camp's bunkhouse until morning for three more, by daylight: *Home by Dark*, *Signal Fires* and *Thin Ice*.

**Driving.** Controller: RT go, LT brake, left stick steer, B handbrake, A get out. Keyboard: W A S D, Space handbrake, E get out. Touch: the stick drives, RUN is the handbrake, USE gets out.

## Features

- Graphics: physically based materials with painted normal maps, soft moonlight shadows, Wally's torch (it casts shadows too), flickering fire light, bloom, falling snow, low drifting fog, a starry sky with clouds and a moon, an animated river and water wheel, glittering snow, snow settling on rooftops and walls, icicles, reflections of the night sky, lantern light and a torch beam glowing in a ground mist that drifts in the wind, Wally's breath and boot prints, swirling embers, frost at the screen edges, and a film-style colour grade with grain and vignette. Three graphics settings: Low, High (adds moonlight shafts, multisampled edges and lens focus when aiming) and Ultra (adds ambient occlusion).
- Wally is modelled on the reference photo: blue suit, red forearms, the red oval **WALLY MAN** badge, the blue mask tied round his eyes, thick black glasses, a pale buzz cut, stubble and a blue cape lined in red.
- Weapons: W-9 Pistol, Scattergun, Rattler SMG, Hand Cannon, Longshot Rifle (zooms in when aiming, shoots through up to three creatures), Thumper grenade launcher, Huntsman Crossbow (silent), Warden Carbine, Firebrand flamethrower, Woodcutter's Axe and knife. Headshots, staggers and weak spots.
- Gore (18+ only): big hits tear off arms, legs and heads, which fly off and land in the snow; creatures that lose both legs crawl after you. Asked once on first launch; adults can turn it off in Settings.
- Crafting: Herb + Grain Spirit make a Tonic, Herb + Scrap a Bandage; Gunpowder and Scrap make ammunition for every gun.
- Enemies: Hollowed, Howlers, the Mallet Brute, the Bone Baron and the Hollow Queen.
- Weapons wear as you use them: worn guns hit softer and jam, broken ones won't fire. Repair them at Old Mags' cart or with a Repair Kit.
- Jars to smash, in different places every game, for ammunition, parts, healing, crowns and sometimes a new weapon.
- Treasures to sell, breakable crates, a map, a compass with the objective marker, and readable notes.
- Three difficulties: Casual, Standard and Nightmare. The game saves at every checkpoint, and the ending screen gives a rank.
- Spoken lines use the device's voices (you can turn them off in Settings).

## Controls

Xbox, PS5 (DualSense), PlayStation 4 and Nacon MG-X / MG-X Pro controllers work from the title screen onwards, with vibration where the browser allows it. On a PlayStation controller A, B, X, Y are ✕ ○ □ △, LB/RB are L1/R1, LT/RT are L2/R2, View is Create (or press the touchpad) and Menu is Options; the game shows those names by itself. If a button does the wrong thing, use **Settings > Set up controller**.

Connect the controller to the device over Bluetooth or USB, open the game and press a button. The PS5 controller's adaptive triggers aren't used, as browsers don't offer them.

| Xbox / Nacon controller | Keyboard & mouse | Action |
|---|---|---|
| Left stick | W A S D | Move |
| Right stick | Mouse | Look |
| LT | Right mouse | Aim |
| RT | Left mouse | Fire |
| A | E | Interact / pick up / confirm |
| B | C | Quick turn / back |
| X | R | Reload |
| Y | V or Q | Knife |
| RB, D-pad ◂ ▸ | 0–9, mouse wheel | Switch weapon (1 pistol, 2 scattergun, 3 hand cannon, 4 knife, 4 again for the axe, 5 SMG, 6 rifle, 7 launcher, 8 crossbow, 9 carbine, 0 firebrand) |
| LB | H | Heal (uses the item that best fits the wound) |
| L3 | Shift | Sprint |
| R3 | L | Torch on/off |
| D-pad ▾ | Ctrl | Crouch |
| D-pad ▴ | M | Map |
| View | Tab / I | Inventory & crafting |
| Menu | Esc | Pause |

Phones and tablets get on-screen controls when you touch the screen; they tuck away while you play with a controller. The on-screen AIM button is a switch: tap it to aim, tap it again to stop.

## Playing together online

Choose **Play Together** on the title screen (or in the pause menu). One player hosts and shares the five-letter code or the invite link; up to three friends choose **Join a friend's game**. Everyone needs the same version of the game: reload the page if it says otherwise.

- The host's story and save are used, so the game ends for everyone when the host leaves. Guests keep their own weapons, supplies and crowns.
- The host should keep the game on screen: browsers stop a game in a hidden tab, and everyone waits until it is back.
- Players' browsers connect directly to each other (WebRTC), so they can see each other's internet address: play with people you know. A free public service (PeerJS) introduces them; it passes on the connection details, and carries the game itself only if a direct connection is not possible. A few networks (some offices, schools and mobile networks) block this.

## Version history

- **2.9**: PS5 and Nacon MG-X Pro controllers. Both work from the title screen on, along with Xbox and PlayStation 4 controllers. With a PlayStation controller the game shows its own button names (✕ ○ □ △, L1, R2, Create, Options), and pressing the touchpad opens the inventory. Controllers whose buttons a browser reports in an unusual order are now sorted out, and if several are connected the game follows the one you press. New in Settings: Controller buttons (choose Xbox or PlayStation names yourself) and Set up controller, which learns any controller by having you press each button in turn.
- **2.8**: Much faster on Low. The Low setting now takes roughly half the work for each frame and looks almost the same: surfaces use a simpler kind of light, the snowy ground (half the cost of the whole picture) reads far fewer textures, and falling snow, mist, shadows and screen effects are lighter. On every setting, scenery and items hidden by the mist are no longer drawn (about 38% fewer draw calls at the start of the game on Low, 20% on High), the sky and the ground are only worked out where they can be seen, and two full-screen steps are now one. Resolution has new 25%, 33% and 40% steps, for phones with very sharp screens, where 50% was still more than Auto.
- **2.7**: Play together online. Up to four players, each on their own device, can do the whole story, the jobs and the drives together. Choose Play Together on the title screen or in the pause menu: one player hosts and gets a five-letter code (and an invite link), and friends join with it at any time. Everyone has their own weapons, supplies and crowns, and a cape in their own colour (red, green, gold or purple), with names and health shown over their heads and on the map. Story items, crowns and new weapons found go to everybody; other supplies go to whoever picks them up. Creatures are tougher for a bigger team. If a friend goes down, stand by them and press the interact button to help them up; if everybody is down, the team goes back to the checkpoint. The pickup and the snowmobile take two players: one drives while the other rides and shoots. The host's save holds the story, and guests keep their own gear for next time.
- **2.6**: Vehicles. A red pickup waits at Pine Halt and a snowmobile at the logging camp: find the pickup's key and the snowmobile's two missing parts, and both are yours to drive around the Lower Vale and the woods, with headlights, engine sound, snow spray, and different grip on road, snow and ice. Creatures bounce off the bumper. Hard knocks wear a vehicle down; a Repair Kit mends it. People you rescue can ride in the back of the pickup. Each has a second seat for a shooter, ready for online play. Two new jobs: Back on the Road and the Medicine Run, a race against the cold round the whole valley.
- **2.5**: Day and night, and changing weather. Once the radio call from the Lower Vale has got through, Wally can rest in the logging camp's bunkhouse until morning (or nightfall). The sun comes up over the Vale, while Grimhollow keeps its endless night. The weather changes as you play: clear skies, snow, fog and blizzards, each with its own light, view and wind, and creatures see less far in thick weather. Three new jobs for daylight: walk three people home to Pine Halt, light five signal fires in a blizzard before the wind puts them out, and face the Ice Walker on the frozen lake.
- **2.4**: A new place to explore: the Lower Vale, an open valley bigger than the village, through a toll gate behind the crashed car. The gate opens once you have met Old Mags. In it are a logging camp, the garage at Pine Halt, a frozen lake, a radio mast on a hill, a farm, a ruined chapel, a quarry and a wolves' den, with their own creatures, jars, notes and treasure. Four jobs can be done there in any order, for crowns and supplies: start the generators and hold the hill while the radio calls for help, clear the den and face the Pale Howler, defeat the Quarry King, and find the four crates from the last truck. The bag has a new Jobs page and the map a second page for the Vale.
- **2.3**: Sound comes back at once after a character speaks. Phones take a game's sound away while the device's own voice talks; the game now checks twenty times a second around every spoken line, instead of once a second, and takes the sound back the moment it is allowed.
- **2.2**: Smoother play, jars to smash, weapons that wear out, and four more weapons. Performance: the map is now drawn in patches, so scenery behind you or lost in the mist costs nothing (about 60% fewer triangles a frame and up to 40% fewer draw calls); its shadows are merged and the two shadow maps take turns; the fires and lamps share a few real lights; blood and boot prints are drawn together; every creature, item and effect is prepared behind the loading screen so the first fight doesn't stutter; and Resolution on Auto now eases the sharpness down for a while when the action gets heavy. Clay jars stand by doors, behind houses and inside the mill, chapel, crypt and shed, in different places every game: smash them for ammunition, crowns, crafting parts and healing. Blue glazed ones are never empty, and the rare gilded ones hold a new weapon or treasure. Weapons lose condition as you use them: badly worn guns hit softer and jam, and at 0% they break. Repair them at Old Mags' new Repair tab or with a Repair Kit (bought, found, or crafted from 3 Metal Scrap); the knife never wears. New weapons: the silent Huntsman Crossbow, the Warden Carbine, the Firebrand flamethrower and the Woodcutter's Axe (at the woodcutter's hut). Fix: gates no longer swing through Wally. The village gate opens away from the winch, and every gate and door is now solid while it moves and after. Also, the characters now always speak English: the spoken lines never told the device which language to use, so on some phones and computers they came out in another one. And sound no longer cuts out for good: phones and browsers can interrupt a game's sound at any moment, and the game now notices and brings it back by itself.
- **2.1**: More weapons, more for sale, and gore. Four new guns: the Rattler SMG (hold to fire a 30-round drum), the Longshot Rifle (zooms in when you aim, and a round goes through up to three creatures) and the Thumper grenade launcher (blows apart everything near where it lands), plus the Hand Cannon; buy them from Old Mags. She also sells Bandages (30% health), Field Medkits (full health), Adrenaline Shots (half damage for 30 seconds), herbs, Grain Spirit and ammunition for every gun, with new upgrades for the SMG and rifle; heal (H / LB) now uses the item that best fits your wounds. Gore, for players aged 18 or over: big hits tear off arms, legs and heads, which fly off and land in the snow, stumps bleed, and creatures that lose both legs crawl after you. The game asks your age once, the first time you play; adults can turn gore off in Settings, and under-18s play without it. On-screen controls: AIM is now a switch, so tap it to aim and it stays aimed until you tap it again. The "Resident Wally" voice on the title screen now plays on phones and in Chrome: it waits for a real tap or click and speaks inside it, and on iPhones the game's sound now plays even with the silent switch on.
- **2.0**: Smoother fights: the frame rate no longer drops badly when several enemies are on screen. Each creature, and Wally himself, was drawn as dozens of separate pieces (and again for every shadow); pieces that move together are now merged, so a fight costs about half the work. Wally's glasses, the merchant's jars and a few pickups used a glass effect that made the whole scene draw twice every frame; they now use plain see-through materials that look the same. Blood, sparks, fire and smoke are drawn in three batches instead of one at a time, and defeated enemies are now freed from memory, so long sessions don't slow down. New: a Resolution option in Settings (Auto, or 50% to 100% of your screen) to trade sharpness for speed, and a deep, scary voice saying "Resident Wally" when you start the game (on your first tap, click or key press on the title screen, as browsers allow no sound before that; it follows the Spoken voices setting).
- **1.9**: The trailer now always plays. Browsers only allow a video to start with sound from a click or tap, so when it was opened with the Xbox controller it just sat there; now it starts muted, with a prompt to turn the sound on (click or tap the video, or press A or Enter where the browser allows it). Watch Trailer is also in the pause menu, and closing it takes you straight back to your game.
- **1.8**: Fix for a black box that could flicker on screen on High and Ultra graphics (in Chrome and Safari), growing, shrinking and vanishing. A few shaders (the lantern light cones and torch beam above all) could produce broken pixels that the glow effect smeared into a box; the shader maths is fixed, and any broken pixel is now blanked before the glow can spread it. The FPS counter also keeps clear of the iPhone's notch and rounded corners and no longer changes width.
- **1.7**: Wally Man refined: his cape is now red, his blue mask is a thick tied band that no longer sinks into the back of his head (with a proper knot and tails), and he has fingers, elbows, kneecaps, a belt with a gold buckle, boot soles and cuffs, a V-neck collar with a bow cord, thicker glasses and gold cape clasps. Playing on a phone or tablet with an Xbox controller now hides the on-screen buttons so they don't cover subtitles and notes (touch the screen to bring them back), and menus then show the controller's buttons. New FPS counter in the top corner (Settings: FPS counter). More graphics: shiny things reflect the night sky and moon, snow settles on rooftops, walls, crates and fences, icicles hang from the eaves, and lantern light and Wally's torch beam glow through the mist.
- **1.6**: Graphics upgrade: moonlight streams through the trees and over the rooftops, a drifting ground mist hangs low over the snow, the snow glitters as you move, Wally's breath clouds in the cold, his boots leave prints in the snow, fires throw up swirling embers, and frost creeps in at the edges of the screen. On High, edges are smoother and the background goes soft when you aim; Ultra adds shading in corners and crevices.
- **1.5**: A page to share the game on TikTok, Facebook and elsewhere: features.html has the trailer, every feature, the controls and share buttons, and links to the game now show a preview picture.
- **1.4**: The first trailer: watch it from Watch Trailer on the title screen (B, Esc or ✕ closes it). Also fixes the Bone Baron: his cloak was on back to front and his collar hid his skull, so his ribcage, glowing heart and crowned skull now show from the front.
- **1.3**: Controller aiming fixes: the crosshair now turns red only when a shot would really hit (head or body, and not through walls), the controller's aim slow-down near creatures now matches where they actually are, and the sticks use a round deadzone so small diagonal aim movements no longer snap sideways.
- **1.2**: Easier to find the woodcutter's hut: a trodden trail with lanterns leads to it from a signpost on the road, its campfire smoke rises above the trees, and a new objective marker shows where to go and how far (it can be turned off in Settings).
- **1.1**: Phone and tablet fixes: tapping New Game and other menu items now works, menus have a close button and tappable tabs, settings change with tappable arrows, and notes close with a tap.
- **1.0**: First release: the village of Grimhollow, four Sigil Masks, the Hollow Queen, Old Mags the tinker, crafting, Xbox controller support.
