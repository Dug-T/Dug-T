// Version number and update notes. Bump VERSION and add a new entry at the top of CHANGELOG for every
// update: players see a "What's New" screen the first time they load a new version.
export const VERSION = '1.44.1';

export const CHANGELOG = [
  { v: '1.44.1', date: '2026-12-22', title: 'Sound and voices together', items: [
    '🔊 Fixed: on phones the sound effects could cut out while units were talking - and the voices could cut out when the sound came back. The game sound now wakes up again as soon as a voice line finishes, never interrupts a voice mid-sentence, and on Android the sung song lyrics are spaced out so they don\'t keep stealing the speaker.',
  ] },
  { v: '1.44', date: '2026-11-23', title: 'Ceilidh Time', items: [
    '🎵 10 new tunes - 29 in all: Ceilidh Chaos, Haggis Hoedown, Loch Ness Lullaby, Tartan Thunder, Irn Bru Boogie, Midge Attack, Goblin Disco Inferno, Zeppelin Raid, Dreadnought Dawn and Caber Toss Shuffle. The Scottish ones have their own sung lyrics and ad-libs ("Hooch!", "Och aye!", "Ya dancer!").',
    '🏴 Loads more Scottish patter: dozens of new Wally Man lines ("Ah am aff like a bride\'s nightie!", "Ah am that hard ah eat cabers fur breakfast!"), new rain, hail, snow and fog lines ("Ah am drookit!", "It is Baltic oot here!", "It is a right haar the day!"), new taunts ("Ye fight like a coo in wellies!"), Scottish last words from your fallen troops, cheekier comebacks from the Wally Squad commander - and a Scottish word of the day on the loading screen.',
  ] },
  { v: '1.43', date: '2026-11-22', title: 'Castles & Coos', items: [
    '📱 Fixed: after turning the phone, parts of the screen could go missing. The game now re-measures the screen several times as the phone turns, uses the area you can actually see, puts the page back in place, and keeps the 3D effects at the right resolution.',
    '🏰 New map: Castle Rock. An ancient castle stands in the middle of the glen. Send up to 8 infantry inside to fire from the battlements, and the castle earns its holder $15 a second.',
    '🐂 Highland coo stampede: on Highland maps a herd of shaggy cattle sometimes thunders right across the battlefield. Get your troops out of the way!',
    '🏛 Hall of Heroes (main menu): your best soldiers and machines from every battle - any unit with 3 or more kills - with their names, ranks and battles.',
    '📊 Live scoreboard in the pause menu: units, army value, buildings, kills and losses for both sides.',
  ] },
  { v: '1.42', date: '2026-11-22', title: 'Crack, Boom, Rumble', items: [
    '⚡ Brand-new thunder, built from a model of a real lightning bolt. Every bit of the jagged, kilometre-long bolt sends out a shock wave: the closest part reaches you first as an ear-splitting CRACK, then the rest rolls in as a deep, grumbling rumble that can last several seconds. Close strikes crack and boom; far-off storms just roll and grumble.',
    '🧊 Hailstorms on the Highland, frost and valley maps: hailstones clatter down and sting infantry caught in the open (never below half health).',
    '🪵 Caber Tosser (Wally Squad): a kilted Highland Games champion who hurls whole tree trunks. TIMBERRR!',
    '🚀 Goblin Rocketeer (Grimlocks): a cackling goblin with a rocket pack who zooms over water and lava firing rockets.',
    '🌌 Northern lights: on clear nights on the frosty and Highland maps, the aurora ripples across the sky.',
  ] },
  { v: '1.41.1', date: '2026-11-22', title: 'Every button in reach', items: [
    '📱 Fixed: on phones and smaller screens, the Menu button (and sometimes Help and Next tune) was hidden behind the build menu. The top bar now always fits beside the build menu: when space runs out, the least-used buttons (Next tune, Rotate, Ping, Taunt...) move into a ⋯ menu.',
  ] },
  { v: '1.41', date: '2026-11-22', title: 'Flags, Haggis & Midges', items: [
    '🚩 Capture the Flag (Skirmish option): grab the enemy flag with any ground unit and bring it home to your own flag. First to 3 captures wins. If the carrier falls the flag drops, and the computer raids your flag too!',
    '🥘 Haggis Launcher (Wally Squad): a truck with a giant mortar that lobs piping-hot haggis across the battlefield. Now and then a haggis survives the landing and runs off - catch it for a bounty!',
    '🎈 Goblin Zeppelin (Grimlocks): a slow, tough airship that drops bombs on whatever is underneath it. Shoot it down before it reaches your base.',
    '🦟 Midge Swarm support power: unleash a cloud of Highland midges. Enemy infantry inside are slowed, itch so much they can barely shoot straight, and get nibbled.',
    '🎖 New medals: Monster Hunter (defeat Nessie), Flag Bearer, Wee Beasties and Flying Haggis.',
  ] },
  { v: '1.40', date: '2026-11-22', title: 'Thunder & Monsters', items: [
    '⚡ Real thunder: a nearby strike now tears the air with a sharp, sizzling CRACK and a BOOM, then a deep rumble rolls round the hills for several seconds. Far-off storms just grumble softly, and the thunder arrives a moment after the flash, like the real thing.',
    '🦕 Nessie! On maps with a sea, the Loch Ness Monster surfaces now and then, bites ships and anyone standing on the shore, then dives away again. Defeat her for a $3,000 bounty.',
    '🛶 Landing Craft: ferries up to 6 infantry across the water. Sail up to a beach and press Unload.',
    '💥 Coastal Gun: a heavy long-range cannon in a shoreline bunker. It pounds ships and anything else near the coast.',
    '📍 Map pings: tap 📍, then tap the map to mark a spot. In online battles your teammate (or opponent) sees it too.',
    '🌈 Rainbows: when the rain clears during the day, a rainbow appears over the battlefield.',
    '🏠 Fixed: civilian houses, Tesla Coils and Flame Towers had broken foundations.',
    '🎖 Fixed: in campaign missions, things you aren\'t allowed to build in that mission said "Requires: a producer". They are now hidden, and a tab with nothing available says so.',
  ] },
  { v: '1.39', date: '2026-11-21', title: 'Rule the Waves', items: [
    '⚓ Naval battles: build a Shipyard on the shore, then launch Gunboats, Destroyers (their sonar finds submarines), Submarines (they dive out of sight and torpedo ships) and the mighty Dreadnought (long-range guns that shell the coast). Find them in the new NAVY tab.',
    '🌊 New map: Kelpie Loch - a great sea loch splits the glen in two. Rule the waves, or march the long way round by land. (Ships need a proper sea, so the NAVY tab only appears on maps with enough open water.)',
    '🤝 Online co-op: team up with a friend against the computer. Under Online Battle, choose 🤝 Co-op or 🤝 Co-op Hard. You share one base, one bank account and one army.',
    '🎬 Battle replays: after a Skirmish, Survival or Campaign battle, press 🎬 Watch replay to see the whole battle again from any angle at up to 8× speed. Your last battle is also on the main menu.',
    '🤖 The computer now builds a navy on water maps.',
  ] },
  { v: '1.38', date: '2026-11-21', title: 'Gold Stars & Tartan Tanks', items: [
    '🔷 More polygons: on Medium, High and Ultra graphics, wheels, gun barrels, domes, tanks and trees are built from many more polygons, so they look smoother.',
    '★ Base upgrades: select a building and press ★ Upgrade to make it level 2. Every upgrade gives +50% armour, plus: power plants make +60% power, barracks, factories and helipads build 50% faster, refineries pay 25% more, defences fire 40% faster, and bunkers hold one more soldier. Upgraded buildings show gold stars, and the enemy AI upgrades too.',
    '🏴 Army skins: Woodland Camo, Tiger Stripes, Tartan, Digital Camo, Chrome, Gold Trim, Carbon Fibre and Legend. Each one unlocks at a higher Commander rank. Pick one under Army skin in the Skirmish, Survival and Sandbox menus.',
    '💬 Taunts: tap 💬 during a battle to shout at the enemy (Wally Man has plenty of Scottish insults). The enemy commander shouts back, and in online battles your opponent sees your taunt.',
    '🎖 Three new campaign missions: Operation Haggis Supper (rescue four kidnapped scientists with a commando team), Road to Glen Crystal (escort supply trucks through ambushes) and The Dragon\'s Lair (a boss fight against Auld Scorchie, the Ancient Dragon, and its wyverns).',
    '🌍 World leaderboard: post your Survival scores and Daily Challenge times and compare them with commanders around the world (main menu → World Leaderboard). It goes live once the scores table is set up.',
  ] },
  { v: '1.37.1', date: '2026-11-21', title: 'Tech pictures', items: [
    '🖼 Fixed: the Tech tab upgrades showed no pictures on some phones. They now have proper 3D pictures - an armoured tank, a soldier in a vest, a glowing shell, crystals, a gear and a telescope.',
  ] },
  { v: '1.37', date: '2026-11-21', title: 'Ice Cream & Poison Gas', items: [
    '❄ Freeze Tank (Wally Squad): its cryo beam frosts enemies over and slows them to half speed.',
    '☣ Toxic Trooper (Grimlocks): lobs gas canisters that leave poisonous green clouds.',
    '🍦 The Ice Cream Van: every few minutes it trundles about playing its jingle and patching up everyone nearby. Only a monster would blow it up...',
    '🏜 New map: Red Canyon - red-rock mesas, cactus and oases.',
    '🎖 New medals: You Monster and Canyon Conqueror.',
  ] },
  { v: '1.36', date: '2026-11-21', title: 'Here Be Dragons', items: [
    '🎤 A lot more vocals: lyrics every couple of bars, new verse lyrics for every tune, "Yeah! Woo!" ad-libs, louder singers with backing vocals, and a hype man who counts each tune in or tells you its name.',
    '🐉 Dragon attacks: from 15 minutes in, an Ancient Dragon swoops in and attacks both sides. Slay it for $5,000!',
    '🎯 Bonus objectives: every skirmish gives you three random side goals, each worth $1,000.',
    '🎖 New medals: Dragonslayer and Overachiever.',
  ] },
  { v: '1.35', date: '2026-11-21', title: 'Pure Dead Brilliant', items: [
    '🏴 Wally Man has loads more Scottish slang - and now talks when he gets a kill, when he is hurt, and when you win or lose. Try selecting him on a sunny day ("Taps aff!") or under a Blood Moon.',
    '🐾 A wild haggis sometimes scurries across the battlefield (especially on Highland Glen). Catch it for $500!',
    '😂 Fallen units sometimes say their last words ("Not the face!"), soldiers go "oof!", and a crowd cheers when you win.',
    '💃 Soldiers left standing around too long get bored and start dancing.',
    '🎤 Every one of the 19 tunes now sings - in the verses as well as the choruses - with new scat ("doo-bah") and robot singers, harmonies, call-and-response and lots more sung lyric lines.',
    '🎉 New mutator: Party Hats - everyone wears a party hat.',
    '🎖 New medals: Haggis Hunter and Party Animal.',
  ] },
  { v: '1.34', date: '2026-11-21', title: 'Sing It Loud', items: [
    '🎤 The soundtrack now has vocals: sung "ooh" and "aah" choirs, a lead singer, "HEY!" gang shouts and a Grimlock war chant.',
    '🗣 Choruses sing a lyric line, like "Wally Squad! Never back down!" (turn it off in the Voice Studio).',
    '🎶 Six new tunes: Wally Squad Anthem, Grimlock War Chant, Crystal Disco, Reggae Recon, Trap Tank and Victory Gospel - 19 in all.',
    '🔀 Tunes now play in a random shuffle: you hear every tune before any repeats.',
  ] },
  { v: '1.33', date: '2026-11-20', title: 'Turn the Tables', items: [
    '🔄 Rotate the map! Twist two fingers on a phone, tap ⟲ / ⟳ to turn 45°, or tap the compass to snap back. (Q / E on a keyboard.)',
    '🚑 Medevac Copter: an unarmed rescue helicopter that heals every unit beneath it.',
    '📦 Supply Drop support power: three supply crates parachute onto the spot you pick.',
    '🌕 Blood Moon nights: sometimes the moon turns red and every weapon hits 25% harder until dawn.',
    '🎖 New medal: Blood Moon Survivor.',
  ] },
  { v: '1.32.1', date: '2026-11-19', title: 'Works on more phones', items: [
    '📱 Wally Squad now loads on older phones (iPhones before iOS 16.4 and older Android browsers).',
    '🛟 If a phone really can\'t run the game, the loading screen now says why and what to try, instead of hanging.',
  ] },
  { v: '1.32', date: '2026-11-19', title: 'Hero Hunt', items: [
    '🎯 Hero Hunt skirmish option: both sides start with their champion (Wally Man or Warlord Grak, with a gold crown) - lose yours and you lose!',
    '⚡ Blink Trooper (Wally Squad): teleports instantly wherever you send him, then fires a laser rifle.',
    '🕳 Tunnel Drill (Grimlocks): burrows underground while it moves - nothing can hit it - then bursts up to drill your base.',
    '🎖 New medal: Headhunter.',
  ] },
  { v: '1.31.1', date: '2026-11-19', title: 'Easier building on phones', items: [
    '🏗 Fixed: tapping the ground to place a building sometimes did nothing on phones (if your finger moved slightly during the tap).',
    '👆 The building outline now appears as soon as you pick it - drag it to a green spot and lift your finger to build.',
  ] },
  { v: '1.31', date: '2026-11-19', title: 'Highland Fling', items: [
    '🏴 Wally Man is now Scottish! New lines like "Gie it laldy!" - and a Scottish voice on devices that have one.',
    '☔ Select Wally Man in the rain and he tells you: "It\'s pishing doon!"',
    '🏞 New map: Highland Glen - heather, pines, dark lochs and shaggy Highland cows. Usually raining.',
    '🎵 Bagpiper (Wally Squad) and War Drummer (Grimlocks): nearby allies fire 25% faster.',
    '🎶 New bagpipe battle tune: Highland Charge.',
    '🎖 New medal: Braveheart.',
  ] },
  { v: '1.30', date: '2026-11-19', title: 'Blossom & Boulders', items: [
    '🐭 Wally Man now has a squeaky superhero voice!',
    '🌸 New map: Blossom Gardens - pink cherry trees, koi ponds and drifting petals.',
    '🪨 Bone Catapult (Grimlocks): hurls flaming boulders a very long way.',
    '🛡 Shield Projector (Wally Squad): a bubble that makes your units inside take 40% less damage.',
    '🎖 New medal: Petal Power.',
  ] },
  { v: '1.29', date: '2026-11-19', title: 'Spies & Starlight', items: [
    '🗣 Wally Man has a much clearer voice, and the music dips while he talks so you can hear him.',
    '🔇 Silly novelty voices (bubbles, robots, whispers) are never used for any unit.',
    '🕵 Spy (both sides): enemies ignore him - send him into an enemy building to steal cash, black out their power or reset their superweapon. Attack Dogs can sniff him out!',
    '🌌 Northern lights over the snow maps, and shooting stars on clear nights.',
    '🎖 New medal: Double Agent.',
  ] },
  { v: '1.28.1', date: '2026-11-19', title: 'Always up to date', items: [
    '🔄 Updates now load straight away instead of showing an old version from your browser\'s memory.',
    '🆕 If a newer version comes out while the game is open, a "tap to update" banner appears on the main menu.',
  ] },
  { v: '1.28', date: '2026-11-19', title: 'Giants & Thunder', items: [
    '🤖 Wally Mech (Wally Squad): a towering two-legged battle walker with twin shoulder cannons.',
    '👹 Cave Troll (Grimlocks): a huge club-swinging brute that heals its own wounds.',
    '⛈ Thunderstorms now throw real lightning strikes that can hit your troops.',
    '🌋 The volcano on Magma Rift erupts, raining lava bombs.',
    '🎖 New medal: Giant Slayer.',
  ] },
  { v: '1.27', date: '2026-11-19', title: 'Bounty Hunters', items: [
    '💰 Bounty Convoys: an armoured cash truck crosses the map every few minutes. Destroy it before it escapes for $1,500!',
    '🛬 Reinforcements support power: two tanks parachute onto the battlefield.',
    '🐟 Fish leap out of the lakes and 🦋 butterflies flutter over the grass.',
    '📜 Update numbers and this What\'s New screen.',
    '🎖 New medal: Highway Robbery.',
  ] },
  { v: '1.26', date: '2026-11-19', title: 'King of the Hill', items: [
    '👑 King of the Hill skirmish option: hold the glowing ring for 3 minutes to win.',
    '🐉 Wyvern Rider (Grimlocks): a fire-breathing flying beast.',
    '⚡ Tesla Truck (Wally Squad): mobile chain lightning.',
    '✨ Fireflies after dark.',
  ] },
  { v: '1.25', date: '2026-11-19', title: 'Autumn Hollow', items: [
    '🍂 New map: Autumn Hollow, with red and gold woods and drifting leaves.',
    '💣 Grenadier (Wally Squad) and 🧨 Goblin Boomer (Grimlocks).',
    '🐑 Sheep, cows and penguins graze on the maps.',
  ] },
  { v: '1.24', date: '2026-11-19', title: 'Towers & Houses', items: [
    '⚡ Tesla Coil and 🔥 Flame Tower faction defences.',
    '🏠 Civilian houses your infantry can move into and hold.',
  ] },
  { v: '1.23', date: '2026-11-19', title: 'Pause menu fix', items: ['The pause menu is no longer hidden behind the build menu.'] },
  { v: '1.22', date: '2026-11-19', title: 'Things That Go Boom', items: [
    '🌲 Forests can be blown down by big explosions.',
    '🛢 Explosive fuel barrels, tread tracks, shell casings and a cinematic filter.',
  ] },
  { v: '1.21', date: '2026-11-19', title: 'Good Boys', items: [
    '🐕 Attack Dogs, veteran nicknames, birds and rainbows.',
    '"Loading Wally Squad" screen, Wally Man photo and copyright on the main menu.',
  ] },
  { v: '1.20', date: '2026-11-19', title: 'Find the enemy', items: ['🎯 Find enemy base button.'] },
  { v: '1.19', date: '2026-11-19', title: 'Soundtrack', items: ['🎵 12-tune soundtrack and 12 more Wally Man introductions.'] },
  { v: '1.18', date: '2026-11-19', title: 'Watch & Win', items: ['📺 Watch AI Battle, 🗿 Victory Monument, ✈ Strike Jet and the Emerald Isles map.'] },
  { v: '1.17', date: '2026-11-19', title: 'Menu fit', items: ['The main menu shows every option without scrolling.'] },
  { v: '1.16', date: '2026-11-19', title: 'Smooth scrolling', items: ['Menus scroll with a finger, including in Facebook\'s in-app browser.'] },
  { v: '1.15', date: '2026-11-18', title: 'Tip jar', items: ['☕ Ko-fi tip jar.'] },
  { v: '1.14', date: '2026-11-18', title: 'Legion Rising', items: ['👹 Grimlock campaign, enemy taunts, victory fireworks and cheat codes.'] },
  { v: '1.13', date: '2026-11-18', title: 'Scorcher voices', items: ['12 Wally Man introductions for the Scorcher.'] },
  { v: '1.12', date: '2026-11-18', title: 'Colours', items: ['🎨 Army colours, repeat production, Grimlock Shaman and meteor showers.'] },
  { v: '1.11', date: '2026-11-18', title: 'Shuffle', items: ['🎵 Six-tune shuffled soundtrack.'] },
  { v: '1.10', date: '2026-11-18', title: 'Sandbox', items: ['🧪 Sandbox mode, Sky Hauler, battle log, finale camera and a brighter night.'] },
  { v: '1.9', date: '2026-11-18', title: 'Warlord', items: ['👹 Warlord Grak, Skimmer Hovercraft, EMP Strike, Heroic rank and Natural Disasters.', 'Units fight back when fired upon.'] },
  { v: '1.8', date: '2026-11-18', title: 'Magma Rift', items: ['🌋 Magma Rift map, Battle Bunker, mutators, Daily Challenge, Boot Camp, APC and more.', 'Performance pass for phones.'] },
  { v: '1.7', date: '2026-11-18', title: 'FPS counter', items: ['Visible FPS counter.'] },
  { v: '1.6', date: '2026-11-18', title: 'Map Editor', items: ['🗺 Map Editor, research upgrades, unit stances and photo mode.'] },
  { v: '1.5', date: '2026-11-18', title: 'Survival', items: ['☠ Survival mode, support powers and medals.'] },
  { v: '1.4', date: '2026-11-18', title: 'Graphics', items: ['Graphics settings, supply crates, tech buildings, waypoints and the Unit Designer.'] },
  { v: '1.3', date: '2026-11-18', title: 'Wally Man', items: ['🦸 Wally Man, the caped Gatling-gun hero.'] },
  { v: '1.2', date: '2026-11-18', title: 'Phones', items: ['Better landscape play on phones.'] },
  { v: '1.1', date: '2026-11-18', title: 'Sidebar', items: ['Build sidebar fits on phones.'] },
  { v: '1.0', date: '2026-11-18', title: 'Launch', items: ['Wally Squad launches: campaign, online play, superweapons, maps, weather and voices.'] },
];

// Is a newer version on the server than the one running? (asks for version.js, skipping every cache)
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
export async function checkForUpdate() {
  try {
    const r = await fetch(new URL(`version.js?check=${Date.now()}`, import.meta.url), { cache: 'no-store' });
    if (!r.ok) return null;
    const m = (await r.text()).match(/VERSION = '([\d.]+)'/);
    return m && newer(m[1], VERSION) ? m[1] : null;
  } catch { return null; }
}
// keep the game files fresh after every update (see sw.js)
export function registerUpdater() {
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' }).catch(() => {}); } catch { /* ignore */ }
}
// throw away any saved copies and load the newest version
export async function updateNow() {
  try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch { /* ignore */ }
  try { const regs = await navigator.serviceWorker?.getRegistrations?.(); for (const r of regs || []) await r.update(); } catch { /* ignore */ }
  location.reload();
}

const KEY = 'ws_seen_version';
export function isNewVersion() { try { return localStorage.getItem(KEY) !== VERSION; } catch { return false; } }
export function markSeen() { try { localStorage.setItem(KEY, VERSION); } catch { /* ignore */ } }

// fill the What's New panel: the newest update in full, older ones underneath
export function buildNews(el) {
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const [latest, ...older] = CHANGELOG;
  let h = `<div class="newsHead"><span class="newsVer">v${latest.v}</span> <b>${esc(latest.title)}</b> <span class="newsDate">${latest.date}</span></div><ul class="newsList">${latest.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
  h += '<div class="label">Earlier updates</div><div class="newsOld">';
  for (const c of older) h += `<div class="newsRow"><span class="newsVer">v${c.v}</span> <b>${esc(c.title)}</b> <span class="newsDate">${c.date}</span><div class="newsSub">${c.items.map(esc).join(' ')}</div></div>`;
  el.innerHTML = h + '</div>';
}
