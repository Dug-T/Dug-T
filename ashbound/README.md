# ASHBOUND: SURVIVE THE ERUPTION

*“The island is paradise. The mountain has other plans.”*

An open-world island survival game for the browser, played in third person. You are stranded on a tropical island with a volcano that is waking up. Before the final pyroclastic surge you have to find a way off the island, or a way to live through it.

Open `ashbound/index.html` from any web server (GitHub Pages works). Nothing needs installing: Three.js is bundled in `lib/`, and the island, its textures, the characters and every sound are generated in code. It plays on phones (touch controls, landscape), on PC and Mac (keyboard and mouse) and with game controllers.

## The game

- **The island**: a procedurally built tropical island, the same one every time, with white beaches, a reef, dense palm jungle, hibiscus, cliffs to the west, a fishing village, a plane wreck, a ranger station with a lookout tower and helipad, a jungle spring, a rock pool and a 1943 bunker dug into a hillside. The volcano fills the north of the island.
- **The eruption**: the clock in the corner counts down to the surge. The mountain moves through five stages: **Calm** (steam and birdsong), **Unrest** (tremors, a darkening plume, the birds leave), **Ashfall** (the sky goes dark, ash fills the air and your lungs), **Eruption** (lava bombs whistle down, lava flows pour down the valleys, forest fires) and the **Pyroclastic surge** that rolls over the whole island. The sun goes from morning to a red dusk as it happens.
- **Survival**: health, stamina, hunger, thirst and clean air. Eat coconuts, bananas and mangos, drink at the well, the spring or the rock pool (and fill your canteen), and wear an ash mask or get under a roof when the ash falls. Sprinting, swimming and the heat all take their toll. Lava bombs, lava, falls and drowning hurt.
- **The jeep**: the survey team's jeep is parked by the camp with the keys in it. It seats you and three followers, has headlights for the ash and the dusk, won't swim or climb cliffs, stops dead against palms, and lava or a falling rock will wreck it.
- **Day and night**: the island clock runs from 08:00 on day 3 to sunset on day 4, so night falls during the ashfall and the surge comes at sunset. Nights are dark, lit by the moon, the lava and your fires. Build a campfire from two logs and two stones to rest and recover beside it, and carry a torch (a log and some cloth) that lights itself in the dark.
- **Food and wildlife**: grab crabs on the beaches, spear fish in the shallows with a crafted spear, and cook them on a fire (raw food makes you ill). Goats graze the high ridges and flee the mountain as it wakes.
- **Shelters**: build a lean-to from logs, vines and palm fronds to keep the ash off and sleep under.
- **The quad bike**: parked at the ranger station, faster and nimbler than the jeep, climbs steeper slopes, seats two.
- **Dr Osei's journal**: twelve pages hidden around the island, read aloud as you find them.
- **The lighthouse**: light the lamp on the western cliffs with two logs and some cloth, and the helicopter finds the island much faster.
- **Volcanic gas**: from the unrest onwards, sulphur gas pools in the hollows below the cone. Smell rotten eggs, get uphill.
- **Radio and waypoints**: the observatory broadcasts warnings you can hear in the jeep and at the ranger station; tap the map to set a waypoint.
- **Weather**: tropical rain squalls before the ash comes. Stand out in one to fill your canteen.
- **Photo mode** (pause menu) and **achievements** (title screen).
- **Crafting**: braid vines into rope, make a stone axe (then chop palms for logs), make an ash mask from cloth, and bandages.
- **Four ways out**:
  - ⛵ **The raft**: 10 logs, 3 ropes and the tarpaulin from the plane wreck. Build it in stages on Raft Beach, launch it, and paddle out past the reef.
  - 🚤 **The skiff**: Kai's boat lies by the village jetty. Patch it with two logs and a rope, fit the plane's battery, and motor out past the reef, fast but the battery is the same one the radio needs.
  - 📡 **The radio**: find the battery (in the nose of the plane), the antenna (the snapped mast at the ranger tower) and the handset (the village radio hut). Repair the ranger radio and a helicopter comes to the helipad. Be on the pad when it lands.
  - 🚪 **The bunker**: stock the old shelter with four waters, four meals and an ash mask, then seal the steel door and wait out the surge.
- **Voices and subtitles**: the survivors speak their lines, the narrator reads the stage warnings and endings, and everything spoken is also shown as text, so the game plays fully with the sound off and for players who are deaf or hard of hearing. Voices use the speech built into your phone or computer and can be switched off.
- **What the survivors want**: Dr Osei won't leave without her seismometer data (Ranger Station porch), Kai without his grandmother's pendant (Raft Beach), Lena without the station logbook (by the old bunker door). Old Pete won't go anywhere without Biscuit, his dog, who bolted towards the jungle spring. Once they tell you, it's marked on your compass and map.
- **Sleep**: tap USE at a lit fire at night, or sleep under a roof, to wake fully rested at dawn. The mountain carries on while you sleep.
- **The other survivors**: Dr Amara Osei (volcanologist, at the camp), Kai Tane (fisherman, in the village), Tomas Reyes (the injured pilot at the wreck, who needs a bandage before he can walk), Lena Hart (the ranger) and Old Pete (the hermit at the bunker). Each has their own advice as the stages change. Talk to them, then press again and they follow you. Anyone with you when you launch, lift off or seal the door is saved; the end screen counts them.
- **Pace**: Relaxed (40 minutes to the surge), Standard (24) or Hardcore (14, and everything hurts more).
- **Graphics**: Low for older phones, High (soft shadows, bloom, film grade), or Ultra for PCs and Macs (adds ambient occlusion, bigger and sharper shadows and a denser jungle). The island, sea and sky are shader-driven: wet sand, breakers along the shore, a drifting eruption column and ash that greys the whole world out.
- The game saves itself as you play and from the pause menu; **CONTINUE** on the title screen picks it back up.

## Controls

| Action | Keyboard / mouse | Phone | Controller |
|---|---|---|---|
| Move | WASD or arrows | Left stick | Left stick |
| Look | Mouse (click the game first) | Small stick, or drag the right of the screen | Right stick |
| Sprint | Shift | SPRINT | LT |
| Jump | Space | JUMP | A |
| Use / pick up / talk / chop (hold) | E or left click | USE | Y or RT |
| Crafting | C | CRAFT | X |
| Map | M or Tab | MAP | LB |
| Eat / drink / use item | 1 – 8, or click the item | Tap the item | — |
| Camera distance | V | CAM | R3 |
| Drive the jeep | W / S, A / D, Space brake | Stick, JUMP brake | Left stick, A brake |
| Pause | Esc or P | II | Start |

## Multiplayer

Version 1.0 is single player with NPC survivors. The world is seeded and deterministic (every player gets the same island), the game state is kept in plain objects (`ASH.game`, `ASH.player`, NPC states) and inputs are reduced to a small set of actions, so a later version can sync players over the network without rebuilding the game.

## Versions

- **4.8**: a 50-second game trailer rendered from the real game, with an original soundtrack.
- **4.7**: up to 6 players in multiplayer; full Xbox controller support (menus, map cursor, items, quick chat, button prompts).
- **4.6**: much faster Ultra graphics on phones (half-resolution ambient occlusion, cheaper light shafts and reflections, far-off characters culled, automatic trimming if a phone can't keep up).
- **4.5**: other online players shown live on the map as coloured arrows with their name and distance, plus a players list.
- **4.4**: random, spread-out start points for every player in multiplayer; App Store and Google Play packaging (`ashbound-app/`) and a privacy policy.
- **4.3**: an online game browser listing every hosted game, and named games (public or private) when hosting.
- **4.2**: clearer shallows, foam round objects in the water and cliff spray; volumetric cloud deck with lightning on Ultra; a bunker interior with a swinging lamp; a climbable lighthouse with a turning lens; photo mode filters, poses and hide-me.
- **4.1**: breathing, panting and coughing; bouncing backpacks; trodden grass and wind gusts; lava fountains and tube skylights; tumbling boulders; glowing night surf and a moonlight path on the sea.
- **4.0**: a new island layout every game (coastline, mountain, hills and inland places); Rush mode, a co-op race for the helicopter's seats.
- **3.9**: wild boar, thieving monkeys and stranded turtles; fishing rod; stilt hut, rain catcher, drying rack and lava wall; tropical storm event; stranded tourists to rescue.
- **3.8**: character creator with unlockable outfits; accessibility options (colour-blind modes, subtitle size, left-handed layout, rebindable keys, rumble toggle); co-op pings, quick chat and revives; controller rumble.
- **3.7**: a ⏱ TIMER option on the title screen to choose how long until the surge (3 to 90 minutes, or Auto).
- **3.6**: online co-op for up to four players with shared island, clock and escape progress.
- **3.5**: lip sync, blinking and glancing eyes, hair locks and creased clothes; distant palm stand-ins; anti-aliased foliage edges.
- **3.4**: volcanic lightning, a rolling surge wall, lava breakouts, toppling burning palms, burning and sagging huts, puddles, underwater sunbeams, valley mist and red volcanic sunsets.
- **3.3**: diving with a reef, sunken crates and groupers; the seaplane escape; earthquakes with landslides, cracks and a collapsing rope bridge; pumice rafts.
- **3.2**: Ultimate 5-minute pace, a different mountain every game, injuries, survivor morale, map fog of war, and Dr Osei's seismometers.
- **3.1**: characters stay upright on slopes with each foot placed on the ground, and a foot always planted while walking and running.
- **3.0**: unbroken tyre tracks on every kind of ground; the phone look stick moved to the right, above the buttons.
- **2.9**: volumetric light shafts (Ultra), rolling ocean swells and whitecaps, cloud layers lit by the eruption, lava steam and new rock at the sea, heat haze over lava, ash build-up, wet clothes, seabird flocks, slow-motion and an eruption camera sweep.
- **2.8**: rescue ship, lahars, tsunami, lava tubes, survivor skills, rival survivor Rourke, quad trailer, daily island and modifiers; sea waves animate again.
- **2.7**: animated, realistic flames for every fire and the torch; quieter rain and fire sounds.
- **2.6**: performance: fixed the frame rate sliding over time (spent particles still drawn), a light budget (4 lights instead of 20), adaptive resolution for hot phones, area culling for vegetation, lighter settings on phones.
- **2.5**: phone title screen fixed (two columns in landscape, title fully on screen); © Douglas Thomson credit.
- **2.4**: fixed the GRAPHICS button getting stuck on Ultra.
- **2.3**: the lighthouse and its beacon; sulphur gas pockets; observatory emergency broadcasts; map waypoints; sea reflections on Ultra; plants that part around you; cooling lava crust; raindrops on the lens; ash on clothes.
- **2.2**: ULTRA graphics (ambient occlusion, bigger and sharper shadows, denser jungle); lens flare; depth of field in photo mode; speed blur; footprints and tyre tracks; dawn mist and rainbows; headlight beams.
- **2.1**: the 24-minute game restored; fishing, crabs and cooking; crabs, goats and fish schools; build lean-to shelters; the quad bike; twelve journal pages; photo mode; rain squalls; seventeen achievements.
- **2.0**: survivor objectives (the data logger, the pendant, the logbook) and Biscuit, Old Pete's lost dog; surface footsteps for sand, grass, rock, ash and water; sleep till dawn at a fire or under a roof, at the cost of time.
- **1.9**: day and night on an island clock (08:00 day 3 to sunset day 4); dark nights with moon, stars and crickets; build campfires to rest, recover and light the night; craft a torch that lights itself in the dark.
- **1.8**: Kai's skiff: repair it with the battery, two logs and a rope and motor past the reef, a fourth ending; the battery is now a choice between the skiff and the radio.
- **1.7**: spoken voices for the survivors, the narrator and the player, using the device's built-in speech, with every line still shown as text; VOICES switch on the title and pause screens.
- **1.6**: trunks bend with their crowns in gusting wind; ash greys the jungle and buildings; sea glints, lava glow on the water and steam where flows meet it; crater glow, fireflies at dusk, blowing leaves; chromatic aberration and per-stage colour tints.
- **1.5**: fixed the jeep's suspension leaning the wrong way on side slopes; each wheel now follows the ground under it.
- **1.4**: the survey jeep (drive, passengers, headlights, damage, drowning); luminous pulsing lava with ground glow and lights on the fronts and bombs; heat haze, sun shafts, volcanic lightning with thunder, stars at dusk.
- **1.3**: start at the foot of the volcano; 12 slow, staggered lava flows all round the cone; many more hot rocks and debris that kill survivors too; a billowing eruption plume with bursts; stride-driven walking and slope tilt so nobody floats; terrain bump detail, cloud shadows, seabed caustics, grass tufts, sun glare, seagulls, dust and spray, and a film-grade post pass on High.
- **1.2**: every character is one skinned mesh with blended joints and far more detail (fingers, kneecaps, collars, soles, eyes with lids); reworked walk, run, idle, sit, talk, chop and a proper front-crawl swim; Standard pace temporarily 5 minutes for testing.
- **1.1**: fixed left/right movement being mirrored on the joystick, keyboard, controller and raft; fixed the mirrored compass and map (north is up); FPS counter shown under the stat bars, with a switch in the pause menu.
- **1.0**: first release. A procedurally built tropical island with a live volcano; third-person survival with health, stamina, hunger, thirst and clean air; the five eruption stages (calm, unrest, ashfall, eruption, surge); three escapes (raft, radio and helicopter, bunker); five survivors to find, help and bring along; phone, PC/Mac and controller support.
