// Every number and word of the game's rules: weapons, kit, armour, soldiers, the Murk, research, the workshop and the base.
// Nothing in here touches the page, so the tests in test/ can load it in Node.

// ---------- weapons ----------
// range: how accuracy changes with distance (see rangeMod in tactics.js). ap: action points to fire (everybody has 3 a turn).
export const WEAPONS = {
  // Brigade, tier 1: ordinary guns
  carbine: { name: 'Curlew Carbine', type: 'rifle', tier: 1, dmg: [3, 5], crit: 10, aim: 0, clip: 4, ap: 2, range: 'mid', snd: 'rifle', fx: 'bullet', burst: 3, price: 40, desc: 'Reliable at any distance. The Brigade issues it by the crate.' },
  shotgun: { name: 'Puffin Scattergun', type: 'shotgun', tier: 1, dmg: [5, 8], crit: 20, aim: 5, clip: 3, ap: 2, range: 'short', snd: 'shotgun', fx: 'pellets', burst: 1, price: 50, desc: 'Brutal within five paces, hopeless past nine.' },
  longrifle: { name: 'Heron Long Rifle', type: 'sniper', tier: 1, dmg: [5, 7], crit: 25, aim: 5, clip: 3, ap: 2, range: 'long', snd: 'sniper', fx: 'bullet', burst: 1, price: 60, desc: 'No drop in accuracy however far away the target is, but clumsy close up.' },
  lmg: { name: 'Bittern Machine Gun', type: 'heavy', tier: 1, dmg: [4, 6], crit: 5, aim: -6, clip: 4, ap: 2, range: 'mid', snd: 'lmg', fx: 'bullet', burst: 6, price: 65, desc: 'Heavy and loud. Chews through cover.' , shred: 1 },
  pistol: { name: 'Wren Pistol', type: 'pistol', tier: 1, dmg: [2, 3], crit: 5, aim: 5, clip: 99, ap: 1, range: 'short2', snd: 'pistol', fx: 'bullet', burst: 1, price: 0, desc: 'One action point a shot and never runs dry.' },
  smg: { name: 'Kittiwake', type: 'smg', tier: 1, dmg: [2, 4], crit: 8, aim: -2, clip: 3, ap: 1, range: 'short2', snd: 'smg', fx: 'bullet', burst: 5, price: 45, desc: 'Light and quick: one action a burst, so it can fire three times a turn. Best close up.' },
  harpoon: { name: 'Fulmar Harpoon', type: 'special', tier: 1, dmg: [6, 9], crit: 15, aim: 4, clip: 1, ap: 2, range: 'mid', snd: 'harpoon', fx: 'harpoon', burst: 1, pins: true, price: 70, desc: 'One big shot, then reload. Whatever it hits is stuck fast and cannot move next turn.' },
  flamer: { name: 'Beltane Burner', type: 'flame', tier: 2, dmg: [5, 7], crit: 0, aim: 25, clip: 4, ap: 2, range: 'flat', max: 6, nocover: true, fire: true, snd: 'flame', fx: 'flame', burst: 8, desc: 'Reaches six tiles, goes round cover and sets the ground alight.' },
  coldGun: { name: 'Cold Snap', type: 'special', tier: 2, dmg: [4, 6], crit: 8, aim: 6, clip: 3, ap: 2, range: 'mid', freeze: true, snd: 'cold', fx: 'cold', burst: 1, desc: 'Bottled sea fog. A frozen creature loses two actions next turn.' },
  rail: { name: 'The Long Goodbye', type: 'special', tier: 3, dmg: [10, 14], crit: 25, aim: 8, clip: 2, ap: 3, range: 'long', pierce: true, snd: 'rail', fx: 'rail', burst: 1, desc: 'Built round a piece of a ship\'s core. Ignores armour, and cover only half helps.' },
  skua: { name: 'Skua Launcher', type: 'launcher', tier: 1, dmg: [3, 5], crit: 0, aim: 4, clip: 2, ap: 2, range: 'mid', blast: 1.6, splash: [2, 3], snd: 'thump', fx: 'shell', burst: 1, price: 95, desc: 'Lobs a shell that bursts on whatever it hits, cover and all. Mind your friends: a miss still goes off somewhere.' },
  rivet: { name: 'Rivet Gun', type: 'smg', tier: 1, dmg: [2, 4], crit: 5, aim: 2, clip: 4, ap: 1, range: 'short2', shred: 1, snd: 'rivet', fx: 'bullet', burst: 2, price: 60, desc: 'Borrowed from the shipyard. Every hit pops a plate off: 1 less armour for the rest of the fight.' },
  claymore: { name: 'Claymore', type: 'blade', tier: 1, dmg: [6, 9], crit: 20, aim: 15, clip: 99, ap: 2, melee: true, snd: 'blade', fx: 'melee', burst: 1, price: 55, desc: 'Five feet of old steel. Only reaches the next tile, but never runs dry, and on guard it strikes whatever comes close.' },
  foghorn: { name: 'Foghorn', type: 'special', tier: 2, dmg: [4, 6], crit: 0, aim: 25, clip: 3, ap: 2, range: 'flat', max: 6, nocover: true, cone: 0.62, snd: 'horn', fx: 'horn', burst: 1, desc: 'Off a decommissioned lightship. Hits every Murk in a wide cone of six tiles, throws them back and leaves them dazed.' },
  forked: { name: 'Forked Lightning', type: 'special', tier: 2, dmg: [6, 8], crit: 10, aim: 5, clip: 3, ap: 2, range: 'mid', chain: 2, snd: 'arcbig', fx: 'arc', burst: 1, desc: 'The bolt jumps from the first Murk to two more close by, for half the damage.' },
  stormblade: { name: 'Storm Claymore', type: 'blade', tier: 2, dmg: [9, 13], crit: 25, aim: 18, clip: 99, ap: 2, melee: true, pierce: true, snd: 'blade', fx: 'melee', burst: 1, desc: 'The same sword, plugged in. Goes through armour as if it was not there.' },
  keeper: { name: 'Keeper\'s Lamp', type: 'heavy', tier: 3, dmg: [9, 13], crit: 10, aim: 6, clip: 3, ap: 3, range: 'long', line: true, snd: 'rail', fx: 'beam', burst: 1, desc: 'A lighthouse you can carry. The beam burns every Murk in a straight line.' },
  // tier 2: arc guns, built from salvage
  arcRifle: { name: 'Stormlight Rifle', type: 'rifle', tier: 2, dmg: [5, 7], crit: 12, aim: 3, clip: 4, ap: 2, range: 'mid', snd: 'arc', fx: 'arc', burst: 2, desc: 'Throws a bolt of tame lightning.' },
  arcShotgun: { name: 'Thunderclap', type: 'shotgun', tier: 2, dmg: [7, 11], crit: 25, aim: 5, clip: 3, ap: 2, range: 'short', snd: 'arcbig', fx: 'arc', burst: 1, desc: 'A close-range wall of electricity.' },
  arcSniper: { name: 'Skewer', type: 'sniper', tier: 2, dmg: [7, 10], crit: 30, aim: 8, clip: 3, ap: 2, range: 'long', snd: 'arcbig', fx: 'arc', burst: 1, desc: 'One long, thin, very final bolt.' },
  arcHeavy: { name: 'Dynamo', type: 'heavy', tier: 2, dmg: [6, 8], crit: 8, aim: -3, clip: 4, ap: 2, range: 'mid', snd: 'arc', fx: 'arc', burst: 5, shred: 2, desc: 'Spins up like a power station.' },
  arcPistol: { name: 'Sparkler', type: 'pistol', tier: 2, dmg: [3, 5], crit: 8, aim: 8, clip: 99, ap: 1, range: 'short2', snd: 'arc', fx: 'arc', burst: 1, desc: 'Pocket-sized storm.' },
  arcSmg: { name: 'Static', type: 'smg', tier: 2, dmg: [4, 5], crit: 10, aim: 2, clip: 3, ap: 1, range: 'short2', snd: 'arc', fx: 'arc', burst: 3, desc: 'A fistful of small lightning for one action.' },
  // tier 3: glimmer guns
  glimRifle: { name: 'Daybreak Rifle', type: 'rifle', tier: 3, dmg: [7, 10], crit: 15, aim: 6, clip: 5, ap: 2, range: 'mid', snd: 'glim', fx: 'glim', burst: 3, desc: 'Fires bottled sunrise. The Murk hate it.' },
  glimShotgun: { name: 'Solar Flare', type: 'shotgun', tier: 3, dmg: [10, 15], crit: 30, aim: 8, clip: 3, ap: 2, range: 'short', snd: 'glimbig', fx: 'glim', burst: 1, desc: 'Stand well back. Then step forward.' },
  glimSniper: { name: 'First Light', type: 'sniper', tier: 3, dmg: [10, 14], crit: 35, aim: 12, clip: 3, ap: 2, range: 'long', snd: 'glimbig', fx: 'glim', burst: 1, desc: 'The last thing a Stilter sees.' },
  glimHeavy: { name: 'High Noon', type: 'heavy', tier: 3, dmg: [9, 12], crit: 10, aim: 0, clip: 5, ap: 2, range: 'mid', snd: 'glim', fx: 'glim', burst: 6, shred: 3, desc: 'Eight barrels of daylight.' },
  glimPistol: { name: 'Matchstick', type: 'pistol', tier: 3, dmg: [5, 7], crit: 10, aim: 10, clip: 99, ap: 1, range: 'short2', snd: 'glim', fx: 'glim', burst: 1, desc: 'Small. Bright. Rude.' },
  glimSmg: { name: 'Sunspot', type: 'smg', tier: 3, dmg: [5, 8], crit: 14, aim: 5, clip: 4, ap: 1, range: 'short2', snd: 'glim', fx: 'glim', burst: 4, desc: 'Sprays daylight, one action at a time.' },
  // the Murk's own
  thorn: { name: 'Thorn-caster', dmg: [2, 4], crit: 8, aim: 0, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 2 },
  thorn2: { name: 'Barbed Caster', dmg: [4, 6], crit: 10, aim: 3, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 3 },
  claw: { name: 'Pincers', dmg: [3, 5], crit: 10, aim: 15, clip: 99, ap: 1, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  maul: { name: 'Long Arms', dmg: [5, 7], crit: 12, aim: 12, clip: 99, ap: 2, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  dazzle: { name: 'Lure Light', dmg: [2, 3], crit: 0, aim: 5, clip: 99, ap: 2, range: 'mid', snd: 'dazzle', fx: 'dazzle', burst: 1 },
  lance: { name: 'Eye Lance', dmg: [5, 7], crit: 20, aim: 6, clip: 99, ap: 3, range: 'long', snd: 'lance', fx: 'lance', burst: 1 },
  spit: { name: 'Brine Spit', dmg: [4, 6], crit: 5, aim: 5, clip: 99, ap: 2, range: 'mid', snd: 'spit', fx: 'spit', burst: 1 },
  tide: { name: 'Riptide', dmg: [6, 8], crit: 12, aim: 8, clip: 99, ap: 1, range: 'mid', snd: 'lance', fx: 'lance', burst: 1 },
  glare: { name: 'Glare', dmg: [1, 3], crit: 0, aim: 5, clip: 99, ap: 1, range: 'mid', snd: 'dazzle', fx: 'dazzle', burst: 1 },
  barb: { name: 'Shell Cannon', dmg: [5, 7], crit: 8, aim: 2, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 1, shred: 1 },
  chill: { name: 'Cold Hands', dmg: [4, 6], crit: 15, aim: 8, clip: 99, ap: 2, range: 'short', snd: 'cold', fx: 'cold', burst: 1 },
  toll: { name: 'Anchor Gun', dmg: [5, 7], crit: 12, aim: 6, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 3 },
  trundle: { name: 'Autocannon', dmg: [4, 6], crit: 8, aim: 0, clip: 99, ap: 2, range: 'mid', snd: 'lmg', fx: 'bullet', burst: 3 },
  muckle: { name: 'Long Cannon', dmg: [7, 10], crit: 10, aim: 5, clip: 99, ap: 2, range: 'long', snd: 'shotgun', fx: 'bullet', burst: 1, shred: 1 },
  spines: { name: 'Bursting Spines', dmg: [4, 6], crit: 0, aim: 30, clip: 99, ap: 1, melee: true, snd: 'spit', fx: 'melee', burst: 1 },
  drip: { name: 'Cold Drip', dmg: [2, 4], crit: 0, aim: 4, clip: 99, ap: 2, range: 'mid', snd: 'cold', fx: 'cold', burst: 1 },
  howk: { name: 'Digging Claws', dmg: [4, 6], crit: 12, aim: 10, clip: 99, ap: 1, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  nip: { name: 'Great Claw', dmg: [6, 9], crit: 10, aim: 12, clip: 99, ap: 2, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  skirl: { name: 'Skirl', dmg: [4, 6], crit: 5, aim: 5, clip: 99, ap: 2, range: 'mid', snd: 'pipe', fx: 'dazzle', burst: 2 },
  sentry: { name: 'Sentry Gun', dmg: [3, 5], crit: 5, aim: 0, clip: 99, ap: 2, range: 'mid', snd: 'rifle', fx: 'bullet', burst: 3 },
};

// ---------- pocket kit ----------
export const ITEMS = {
  frag: { name: 'Frag Grenade', use: 'throw', ap: 2, r: 2.3, dmg: [3, 5], range: 9, n: 1, price: 20, icon: '✸', desc: 'Hurts everything within two tiles and destroys cover.' },
  smoke: { name: 'Smoke Bomb', use: 'throw', ap: 1, r: 2.6, range: 9, n: 1, price: 15, icon: '☁', desc: 'Everyone inside is 25% harder to hit for two turns.' },
  medkit: { name: 'Medkit', use: 'ally', ap: 1, heal: 5, range: 1.6, n: 2, price: 30, icon: '✚', desc: 'Restores 5 health, or stops a downed soldier bleeding.' },
  midges: { name: 'Jar of Midges', use: 'throw', ap: 1, r: 2.4, dmg: [1, 1], range: 9, n: 1, icon: '⁂', desc: 'Highland midges, starved for a week. Aliens inside lose 30 aim and an action point.' },
  net: { name: 'Creel Net', use: 'enemy', ap: 2, range: 2.3, n: 2, icon: '⌗', desc: 'Catches a wounded alien alive (half health or less). The lab pays attention.' },
  arcbomb: { name: 'Arc Bomb', use: 'throw', ap: 2, r: 2.7, dmg: [5, 8], range: 9, n: 1, icon: '⚡', desc: 'A frag grenade with a thunderstorm inside.' },
  firebomb: { name: 'Burning Bottle', use: 'throw', ap: 1, r: 1.9, dmg: [2, 3], range: 9, n: 1, icon: '♨', desc: 'Sets a patch of ground alight for two turns. Costs one action.' },
  coldflask: { name: 'Haar Flask', use: 'throw', ap: 1, r: 2.4, dmg: [1, 2], range: 9, n: 1, icon: '❄', desc: 'Freezes everything inside, friend or foe: two fewer actions next turn.' },
  tonic: { name: 'Lighthouse Tonic', use: 'self', ap: 0, n: 1, icon: '♦', desc: 'Free to use: two more action points this turn. Tastes of engine oil and honey.' },
  mine: { name: 'Whelk Mine', use: 'throw', ap: 1, r: 2, dmg: [6, 9], range: 4.5, n: 2, price: 30, icon: '◍', desc: 'Set it within four tiles. Goes off when a Murk steps next to it. Fliers float over.' },
  flash: { name: 'Flash Powder', use: 'throw', ap: 1, r: 2.9, range: 9, n: 2, price: 18, icon: '✺', desc: 'From the wedding photographer. Every Murk inside loses 25 aim next turn, and any shield of light goes out.' },
  scope: { name: 'Glass Scope', passive: { aim: 8 }, icon: '◎', price: 45, desc: '+8 aim, always.' },
  plates: { name: 'Shell Plates', passive: { hp: 2 }, icon: '▣', desc: '+2 health, always.' },
  boots: { name: 'Hill Boots', passive: { stride: 1 }, icon: '▲', price: 35, desc: '+1 tile of movement for each action point.' },
};
export const ARMOURS = {
  oilskin: { name: 'Oilskin Vest', tier: 1, hp: 0, armour: 0, stride: 0, desc: 'Waterproof. Not much else-proof.' },
  barnacle: { name: 'Barnacle Plate', tier: 2, hp: 3, armour: 1, stride: 0, desc: '+3 health, and every hit does 1 less damage.' },
  tidewoven: { name: 'Tidewoven Suit', tier: 3, hp: 6, armour: 2, stride: 1, desc: '+6 health, 2 less damage a hit, +1 movement.' },
};

// ---------- soldiers ----------
export const RANKS = ['Recruit', 'Private', 'Lance', 'Corporal', 'Sergeant', 'Captain'];
export const XP_FOR = [0, 30, 90, 190, 330, 520];
export const CLASSES = {
  wally: { name: 'Hero', icon: 'W', guns: ['rifle', 'shotgun', 'smg', 'special', 'blade'], start: ['smash'], tree: [['rally', 'thick'], ['closeup', 'steady'], ['second', 'cape'], ['shrug', 'vulture'], ['mighty', 'quick']] },
  breacher: { name: 'Breacher', icon: '⟁', guns: ['shotgun', 'rifle', 'smg', 'flame', 'blade'], start: ['dash'], tree: [['closeup', 'thick'], ['light', 'lowdown'], ['second', 'shrug'], ['vulture', 'quick'], ['mighty', 'reflex']] },
  marksman: { name: 'Marksman', icon: '⌖', guns: ['sniper', 'special'], start: ['deadeye'], tree: [['steady', 'light'], ['vulture', 'watchful'], ['lowdown', 'quick'], ['ghost', 'reflex'], ['chain', 'mighty']] },
  gunner: { name: 'Gunner', icon: '≣', guns: ['heavy', 'flame', 'launcher'], start: ['pin'], tree: [['rocket', 'thick'], ['steady', 'shrug'], ['second', 'watchful'], ['vulture', 'rocket2'], ['mighty', 'reflex']] },
  sapper: { name: 'Sapper', icon: '⚙', guns: ['rifle', 'shotgun', 'smg', 'special', 'launcher'], start: ['barricade'], tree: [['bombs', 'sentry'], ['light', 'thick'], ['lowdown', 'quick'], ['bigbang', 'watchful'], ['shrug', 'reflex']] },
  medic: { name: 'Medic', icon: '✚', guns: ['rifle', 'shotgun', 'smg'], start: ['fieldkit'], tree: [['surgeon', 'light'], ['flare', 'steady'], ['lowdown', 'thick'], ['rally', 'watchful'], ['shrug', 'quick']] },
};
// abilities with `act` are buttons in battle; the others always work
export const PERKS = {
  smash: { name: 'Wally Wallop', act: 'enemy', ap: 2, range: 7, cool: 2, icon: '✊', desc: 'Leap up to 7 tiles and thump an alien for 5 to 8. Never misses. Ready again after 2 turns.' },
  dash: { name: 'Headlong', act: 'self', ap: 0, cool: 3, icon: '»', desc: 'Free: one more action point, which can only be spent moving. Every 3 turns.' },
  deadeye: { name: 'Deadeye', act: 'shot', ap: 3, cool: 2, icon: '⊕', desc: 'A careful shot: +15 aim, +30% critical, half as much damage again.' },
  pin: { name: 'Pin Down', act: 'shot', ap: 2, cool: 1, icon: '⇩', desc: 'Keep an alien\'s head down: -35 aim and no moving without being shot at.' },
  barricade: { name: 'Barricade', act: 'tile', ap: 1, range: 2.3, cool: 2, icon: '▤', desc: 'Unfold a steel barrier on the next tile: solid cover.' },
  fieldkit: { name: 'Field Kit', desc: 'Always carries a medkit with one extra use, and heals from two tiles away.' },
  rally: { name: 'Rally', act: 'self', ap: 1, cool: 4, icon: '⚑', desc: 'Everyone within 7 tiles shakes off fear and gets an action point.' },
  rocket: { name: 'Rocket', act: 'throw', ap: 3, r: 2.7, dmg: [5, 8], range: 15, uses: 1, icon: '➹', desc: 'One rocket each mission. Flattens cover.' },
  rocket2: { name: 'Spare Rocket', desc: 'One more rocket (or a first one).' },
  sentry: { name: 'Sentry Gun', act: 'tile', ap: 2, range: 2.3, uses: 1, icon: '⊥', desc: 'Set up a gun that fires at anything that moves.' },
  flare: { name: 'Sky Flare', act: 'throw', ap: 1, r: 6, range: 18, uses: 2, icon: '☀', desc: 'Light up a wide patch of the map for two turns.' },
  thick: { name: 'Thick-Skinned', desc: '+3 health.' },
  steady: { name: 'Steady Hands', desc: '+12 aim if you have not moved this turn.' },
  closeup: { name: 'In Your Face', desc: '+15 aim and +15% critical within 4 tiles.' },
  light: { name: 'Light Feet', desc: '+1 tile of movement for each action point.' },
  lowdown: { name: 'Low Down', desc: 'Low cover protects you like high cover.' },
  second: { name: 'Second Helping', act: 'shot', ap: 3, cool: 2, icon: '⁑', desc: 'Two shots at one target, each at -10 aim.' },
  shrug: { name: 'Shrug It Off', desc: 'Every hit does 1 less damage, and fire and acid do nothing.' },
  vulture: { name: 'Vulture', desc: '+15 aim and +15% critical against wounded aliens.' },
  quick: { name: 'Quick Reload', desc: 'Reloading is free.' },
  mighty: { name: 'Mighty', desc: '+2 damage with every weapon.' },
  reflex: { name: 'Quick on the Draw', desc: 'Fires back, once a turn, when an alien shoots and misses.' },
  watchful: { name: 'Watchful', desc: 'Guard shots have no aim penalty and you get two.' },
  ghost: { name: 'Hard to Find', desc: '+15 defence when more than 9 tiles from the shooter.' },
  chain: { name: 'Next, Please', desc: 'Killing an alien gives back 2 action points, once a turn.' },
  bombs: { name: 'Deep Pockets', desc: 'Two of every grenade carried.' },
  bigbang: { name: 'Big Bang', desc: 'Explosives do 2 more damage.' },
  surgeon: { name: 'Surgeon', desc: 'Medkits restore 3 more health.' },
  cape: { name: 'Cape of Courage', desc: 'The first hit each mission bounces off the cape.' },
};
export const FIRST = ['Isla', 'Callum', 'Morag', 'Hamish', 'Aila', 'Fergus', 'Eilidh', 'Rory', 'Kirsty', 'Angus', 'Priya', 'Tomasz', 'Zainab', 'Dougal', 'Mairi', 'Kofi', 'Senga', 'Lachlan', 'Yuki', 'Struan', 'Agnes', 'Omar', 'Catriona', 'Bruno', 'Una', 'Ewan', 'Mei', 'Archie', 'Nadia', 'Gregor'];
export const LAST = ['MacAskill', 'Drummond', 'Okafor', 'Rennie', 'Sinclair', 'Kowalski', 'Baird', 'Geddes', 'Shah', 'Buchan', 'McTavish', 'Laing', 'Muir', 'Petrie', 'Tanaka', 'Haddow', 'Orr', 'Lindqvist', 'Gunn', 'Farquhar', 'Adeyemi', 'Selkirk', 'Rahman', 'Tulloch', 'Weir', 'Brodie', 'Costa', 'Kerr'];
export const NICK = ['Tattie', 'Boots', 'Haar', 'Tumshie', 'Lucky', 'Biscuit', 'Thunder', 'Whisper', 'Clype', 'Sparks', 'Bampot', 'Piper', 'Stoater', 'Puffin', 'Granite', 'Wheesht', 'Midge', 'Bracken', 'Glaikit', 'Ember'];

// ---------- the Murk ----------
export const ALIENS = {
  skitter: { name: 'Skitter', hp: 4, aim: 68, def: 8, stride: 6, armour: 0, weapon: 'claw', nerve: 60, xp: 8, desc: 'A crab the size of a sheepdog with far too many elbows. Runs straight at you.' },
  husker: { name: 'Husker', hp: 5, aim: 62, def: 5, stride: 4, armour: 0, weapon: 'thorn', nerve: 60, xp: 10, desc: 'The Murk\'s foot soldier. Knows how to use cover, and grows its own gun.' },
  lamper: { name: 'Lamper', hp: 6, aim: 65, def: 15, stride: 5, armour: 0, weapon: 'dazzle', nerve: 90, fly: true, xp: 14, desc: 'A floating lantern that wraps other Murk in a shield of light and dazzles anyone who looks.' },
  neebur: { name: 'Neebur', hp: 10, aim: 72, def: 5, stride: 6, armour: 0, weapon: 'maul', nerve: 90, xp: 18, desc: 'Looks just like the wee man from number 12. Is not the wee man from number 12.' },
  stilter: { name: 'Stilter', hp: 8, aim: 74, def: 5, stride: 4, armour: 0, weapon: 'lance', nerve: 80, xp: 20, desc: 'Three legs, one eye, and a beam that crosses a whole town.' },
  maw: { name: 'Maw', hp: 17, aim: 66, def: -5, stride: 4, armour: 2, weapon: 'spit', nerve: 100, xp: 30, desc: 'A walking harbour wall. Lobs brine that eats through cover, boots and optimism.' },
  clype: { name: 'Clype', hp: 5, aim: 66, def: 20, stride: 6, armour: 0, weapon: 'glare', nerve: 60, fly: true, xp: 12, desc: 'A flying eye with wings. Tells tales: whoever it marks is easier for every other Murk to hit.' },
  limpet: { name: 'Limpet', hp: 9, aim: 70, def: 0, stride: 2, armour: 2, weapon: 'barb', nerve: 100, xp: 20, desc: 'A slow, armoured shell with a cannon in the top. Clamps down after firing and gets harder still: bring explosives.' },
  smirr: { name: 'Smirr', hp: 8, aim: 72, def: 18, stride: 5, armour: 0, weapon: 'chill', nerve: 90, fly: true, xp: 24, desc: 'Fine rain with hands in it. Vanishes, and comes back on the wrong side of your cover.' },
  brooder: { name: 'Brooder', hp: 20, aim: 70, def: -5, stride: 3, armour: 1, weapon: 'maul', nerve: 100, big: true, xp: 34, desc: 'Mother of Skitters. Hatches more of them until somebody stops it.' },
  bellman: { name: 'Bellman', hp: 14, aim: 76, def: 10, stride: 4, armour: 1, weapon: 'toll', nerve: 100, xp: 40, desc: 'Commands a Murk ship from inside a stolen diving bell. When it tolls, brave people shake and other Murk grow shields.' },
  urchin: { name: 'Urchin', hp: 5, aim: 70, def: 12, stride: 6, armour: 0, weapon: 'spines', nerve: 100, xp: 9, desc: 'A rolling ball of needles that wants to be your friend. Bursts when it reaches you, and when it is shot: do it while it is beside the others.' },
  haarling: { name: 'Haarling', hp: 7, aim: 64, def: 12, stride: 4, armour: 0, weapon: 'drip', nerve: 80, fly: true, xp: 16, desc: 'A drifting bladder of sea fog. Breathes out cloud, and the rest of the Murk shoot from inside it.' },
  howker: { name: 'Howker', hp: 11, aim: 74, def: 5, stride: 4, armour: 1, weapon: 'howk', nerve: 90, xp: 24, desc: 'Digs like a mole and smells like low tide. Goes under your cover and comes up through the floor beside you.' },
  partan: { name: 'Partan', hp: 24, aim: 72, def: -10, stride: 3, armour: 3, weapon: 'nip', nerve: 100, big: true, xp: 40, desc: 'A crab the size of a van. Lowers its shell and runs in a straight line, through whatever is there. Rivets and arc bombs help.' },
  piper: { name: 'Black Piper', hp: 14, aim: 74, def: 12, stride: 4, armour: 1, weapon: 'skirl', nerve: 100, xp: 38, desc: 'It learned one tune and it is not a good one. Murk who hear it move faster: two of them get an extra action every time it plays.' },
  undertow: { name: 'The Undertow', hp: 42, aim: 74, def: 5, stride: 4, armour: 2, weapon: 'tide', nerve: 100, xp: 100, big: true, desc: 'The voice behind the black sky.' },
};

// ---------- research: `days` of work for 5 boffins ----------
export const RESEARCH = {
  murk: { name: 'Murk Anatomy', days: 4, need: [], cost: { body: 2 }, icon: '🜏', desc: 'Cut one open and see what makes it glow.', done: 'Their blood holds the same light as their ships. The boffins call it Glimmer. Everyone does 1 more damage to Skitters and Huskers.' },
  salvage: { name: 'Black Metal', days: 4, need: [], cost: { metal: 8 }, icon: '⛭', desc: 'The hull of their pods is lighter than tin and harder than steel.', done: 'The workshop can now work black metal: Shell Plates and Arc Bombs.' },
  nets: { name: 'Creel Nets', days: 3, need: ['murk'], cost: { money: 40 }, icon: '⌗', desc: 'You learn more from one that is still cross.', done: 'The workshop can build Creel Nets to take wounded aliens alive.' },
  midges: { name: 'Biting Research', days: 3, need: ['murk'], cost: { money: 25 }, icon: '⁂', desc: 'Dr Orr noticed the Skitters avoid the loch in the evenings.', done: 'The workshop can bottle Highland midges.' },
  plate: { name: 'Barnacle Plate', days: 6, need: ['salvage'], cost: { metal: 15 }, icon: '▣', desc: 'Armour that grows back overnight.', done: 'The workshop can build Barnacle Plate.' },
  arc: { name: 'Arc Weapons', days: 7, need: ['salvage'], cost: { metal: 12, glim: 4 }, icon: '⚡', desc: 'Their pods run on tame lightning. Point it the other way.', done: 'The workshop can build the Stormlight Rifle, Thunderclap, Static, Sparkler and Storm Claymore.' },
  arc2: { name: 'Heavy Arc Weapons', days: 6, need: ['arc'], cost: { metal: 18, glim: 6 }, icon: '⚡', desc: 'The same, but bigger.', done: 'The workshop can build the Skewer, the Dynamo and Forked Lightning.' },
  fire: { name: 'Fire Festival', days: 4, need: ['murk'], cost: { money: 35, body: 1 }, icon: '♨', desc: 'The Murk come from the bottom of the sea. They have never met a bonfire.', done: 'The workshop can build the Beltane Burner and Burning Bottles.' },
  cold: { name: 'Bottled Haar', days: 5, need: ['salvage', 'murk'], cost: { metal: 8, glim: 3 }, icon: '❄', desc: 'Their fog is far colder than ours. Dr Orr has some in a flask.', done: 'The workshop can build the Cold Snap and Haar Flasks.' },
  horn: { name: 'The Foghorn Idea', days: 4, need: ['salvage', 'murk'], cost: { money: 40, metal: 6 }, icon: '◁', desc: 'The lightship\'s old horn made a Husker fall over. Dr Orr would like to try it from closer.', done: 'The workshop can build the Foghorn.' },
  ship: { name: 'Ship\'s Core', days: 8, need: ['arc'], wreck: true, cost: { metal: 20, glim: 12 }, icon: '☢', desc: 'Something in the wrecks still hums. Take it apart, slowly.', done: 'The workshop can build the Long Goodbye.' },
  tonic: { name: 'Lighthouse Tonic', days: 4, need: ['murk'], cost: { glim: 4 }, icon: '♦', desc: 'The night watch swear by it.', done: 'The workshop can brew Lighthouse Tonic.' },
  talk: { name: 'Question a Prisoner', days: 5, need: ['nets'], cost: { live: 1 }, icon: '☊', desc: 'Needs an alien caught alive and a Holding Tank.', facility: 'tank', done: 'It sang one note for nine hours. The note is a direction. We know the black sky has a centre.' },
  glim: { name: 'Glimmer Weapons', days: 10, need: ['arc2', 'talk'], cost: { metal: 25, glim: 20 }, icon: '☀', desc: 'Their own light, focused.', done: 'The workshop can build the Daybreak Rifle, Solar Flare, Sunspot and Matchstick.' },
  glim2: { name: 'Heavy Glimmer Weapons', days: 8, need: ['glim'], cost: { metal: 25, glim: 25 }, icon: '☀', desc: 'Stand back.', done: 'The workshop can build First Light, High Noon and the Keeper\'s Lamp.' },
  weave: { name: 'Tidewoven Suits', days: 9, need: ['plate', 'talk'], cost: { metal: 20, glim: 15 }, icon: '≋', desc: 'Living cloth. Do not tumble dry.', done: 'The workshop can build Tidewoven Suits.' },
  kestrel: { name: 'Arc Cannon for the Kestrel', days: 6, need: ['arc'], cost: { metal: 15, glim: 5 }, icon: '✈', desc: 'Give our interceptor something better than harsh language.', done: 'The Kestrel does twice the damage in the air.' },
  spire: { name: 'The Drowned Spire', days: 8, need: ['talk', 'arc2'], cost: { glim: 20 }, icon: '▲', desc: 'Follow the note to where it started.', done: 'Found it: a spire on the sea bed, forty miles out, holding up the black sky. The final mission is on the radar whenever you are ready.' },
};
// ---------- the workshop: `work` is days for 5 engineers ----------
export const BUILDS = {
  shotgun: { kind: 'weapon', work: 1, cost: { money: 40 } }, longrifle: { kind: 'weapon', work: 1, cost: { money: 45 } }, lmg: { kind: 'weapon', work: 1, cost: { money: 50 } },
  frag: { kind: 'item', work: 1, cost: { money: 12 } }, medkit: { kind: 'item', work: 1, cost: { money: 20 } },
  skua: { kind: 'weapon', work: 1, cost: { money: 70 } }, rivet: { kind: 'weapon', work: 1, cost: { money: 45 } }, claymore: { kind: 'weapon', work: 1, cost: { money: 40 } },
  foghorn: { kind: 'weapon', work: 3, need: 'horn', cost: { money: 60, metal: 8 } }, stormblade: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 60, metal: 8, glim: 2 } }, forked: { kind: 'weapon', work: 4, need: 'arc2', cost: { money: 75, metal: 10, glim: 5 } }, keeper: { kind: 'weapon', work: 6, need: 'glim2', cost: { money: 125, metal: 16, glim: 14 } },
  mine: { kind: 'item', work: 1, cost: { money: 20 } }, flash: { kind: 'item', work: 1, cost: { money: 12 } },
  midges: { kind: 'item', work: 1, need: 'midges', cost: { money: 15, body: 1 } },
  net: { kind: 'item', work: 1, need: 'nets', cost: { money: 25, metal: 2 } },
  plates: { kind: 'item', work: 2, need: 'salvage', cost: { money: 30, metal: 4 } },
  arcbomb: { kind: 'item', work: 2, need: 'salvage', cost: { money: 25, metal: 4, glim: 1 } },
  tonic: { kind: 'item', work: 1, need: 'tonic', cost: { money: 20, glim: 2 } },
  firebomb: { kind: 'item', work: 1, need: 'fire', cost: { money: 15 } }, coldflask: { kind: 'item', work: 1, need: 'cold', cost: { money: 20, glim: 1 } },
  smg: { kind: 'weapon', work: 1, cost: { money: 35 } }, harpoon: { kind: 'weapon', work: 1, cost: { money: 50 } }, flamer: { kind: 'weapon', work: 3, need: 'fire', cost: { money: 60, metal: 6 } }, coldGun: { kind: 'weapon', work: 3, need: 'cold', cost: { money: 65, metal: 8, glim: 3 } }, arcSmg: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 55, metal: 7, glim: 2 } }, glimSmg: { kind: 'weapon', work: 5, need: 'glim', cost: { money: 95, metal: 11, glim: 9 } }, rail: { kind: 'weapon', work: 6, need: 'ship', cost: { money: 120, metal: 18, glim: 12 } },
  barnacle: { kind: 'armour', work: 3, need: 'plate', cost: { money: 50, metal: 8 } },
  tidewoven: { kind: 'armour', work: 4, need: 'weave', cost: { money: 90, metal: 10, glim: 8 } },
  arcRifle: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 60, metal: 8, glim: 2 } }, arcShotgun: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 60, metal: 8, glim: 2 } }, arcPistol: { kind: 'weapon', work: 2, need: 'arc', cost: { money: 30, metal: 4, glim: 1 } },
  arcSniper: { kind: 'weapon', work: 4, need: 'arc2', cost: { money: 75, metal: 10, glim: 4 } }, arcHeavy: { kind: 'weapon', work: 4, need: 'arc2', cost: { money: 75, metal: 12, glim: 3 } },
  glimRifle: { kind: 'weapon', work: 5, need: 'glim', cost: { money: 100, metal: 12, glim: 10 } }, glimShotgun: { kind: 'weapon', work: 5, need: 'glim', cost: { money: 100, metal: 12, glim: 10 } }, glimPistol: { kind: 'weapon', work: 3, need: 'glim', cost: { money: 50, metal: 6, glim: 5 } },
  glimSniper: { kind: 'weapon', work: 6, need: 'glim2', cost: { money: 120, metal: 14, glim: 14 } }, glimHeavy: { kind: 'weapon', work: 6, need: 'glim2', cost: { money: 120, metal: 16, glim: 12 } },
};
// ---------- the island ----------
// what carries the squad: seats for soldiers, bays for Trundlers, how big it is (hull cells to each side of the middle, and rows)
export const PLANES = {
  1: { name: 'Gannet', seats: 5, bays: 1, price: 0, size: 1, half: 1, rows: 6, desc: 'Old, loud and still flying.' },
  2: { name: 'Albatross', seats: 7, bays: 2, price: 420, size: 1.2, half: 1, rows: 7, desc: 'Longer hold, six fans and proper seats.' },
  3: { name: 'Sea Eagle', seats: 9, bays: 3, price: 950, size: 1.42, half: 2, rows: 9, desc: 'The biggest thing that will land on Skerry Light. Just.' },
};
// robot cannons on tracks, bought in the hangar
export const ROVERS = {
  trundler: { name: 'Trundler', price: 130, hp: 12, armour: 1, stride: 4, aim: 68, weapon: 'trundle', desc: 'A robot autocannon on tracks. Needs no cover, feels no fear, and soldiers can shelter behind it.' },
  muckle: { name: 'Muckle Trundler', price: 320, need: 'plate', hp: 20, armour: 2, stride: 3, aim: 70, weapon: 'muckle', rockets: 2, desc: 'The big one: a long cannon that cracks armour, thick plate and two rockets for each mission.' },
};
export const ROVER_NAMES = ['Haggis', 'Tattie', 'Stovies', 'Bannock', 'Clootie', 'Skirlie', 'Crowdie', 'Bridie', 'Neep', 'Cullen'];
export const FACILITIES = {
  light: { name: 'Lighthouse', room: 'ops', base: true, power: 0, desc: 'Operations: the radar, the calendar and every mission.' },
  hangar: { name: 'Hangar', room: 'hangar', base: true, power: 0, desc: 'Home of the aircraft, the Kestrel and the Trundlers.' },
  bunks: { name: 'Bunkhouse', room: 'barracks', base: true, power: 0, desc: 'Recruit, train, dress and arm your soldiers.' },
  lab: { name: 'Laboratory', room: 'lab', base: true, power: 0, desc: 'Boffins turn dead aliens into good ideas.' },
  shop: { name: 'Workshop', room: 'workshop', base: true, power: 0, desc: 'Engineers turn good ideas into guns.' },
  store: { name: 'Quayside Store', room: 'store', base: true, power: 0, desc: 'Buy guns and kit, and sell what the Murk leave behind.' },
  sick: { name: 'Sick Bay', cost: 90, days: 5, power: 2, desc: 'Wounds heal twice as fast.' },
  turbine: { name: 'Wind Turbine', cost: 60, days: 4, power: -5, many: 3, desc: '5 more power for the island.' },
  mast: { name: 'Listening Mast', cost: 110, days: 6, power: 2, desc: 'Earlier warning: missions wait 2 days longer, and dread rises more slowly.' },
  drill: { name: 'Drill Hall', cost: 120, days: 6, power: 2, desc: 'One more seat on every aircraft, and recruits arrive as Privates.' },
  tank: { name: 'Holding Tank', cost: 100, days: 5, power: 3, need: 'nets', desc: 'Somewhere to keep an alien that is still alive.' },
  lab2: { name: 'Cold Lab', cost: 130, days: 7, power: 3, desc: 'Research is 30% faster.' },
  forge: { name: 'Black Forge', cost: 130, days: 7, power: 3, need: 'salvage', desc: 'Everything takes a third less black metal and work.' },
};
export const SECTORS = [
  { id: 'north', name: 'The Northern Isles', a: 0 }, { id: 'east', name: 'The East Coast', a: 72 }, { id: 'south', name: 'The Borders', a: 144 }, { id: 'west', name: 'The West Coast', a: 216 }, { id: 'glens', name: 'The Glens', a: 288 },
];
export const TOWNS = { north: ['Skarvoe', 'Hamnay', 'Stromkirk'], east: ['Kirkhaven', 'Portcullen', 'Inverbrack'], south: ['Langholmbrae', 'Mirkside', 'Tweedfoot'], west: ['Lochgarve', 'Port Selkie', 'Arnish'], glens: ['Kinlochbeg', 'Strathmirk', 'Glen Dreich'] };
export const MISSIONS = {
  clear: { name: 'Murk Landing', brief: 'Pods are down in the streets. Clear every last one.', biome: ['town', 'harbour', 'castle', 'fair', 'station', 'rig'] },
  rescue: { name: 'Neighbours in Danger', brief: 'People are trapped. Reach them and send them to the aircraft. Beware: one of them may not be a person.', biome: ['town', 'harbour', 'fair', 'station', 'castle'] },
  device: { name: 'Black Beacon', brief: 'The Murk have planted a beacon. Shut it down before the timer runs out, then clear the area.', biome: ['town', 'harbour', 'glen', 'castle', 'rig', 'station'] },
  crash: { name: 'Fallen Pod', brief: 'The Kestrel brought one down. Go in through the ramp, the torn hull or a hole of your own, and clear it room by room. Plenty of black metal and Glimmer inside.', biome: ['glen'] },
  core: { name: 'Sleeping Giant', brief: 'A Leviathan has come down in one piece and its core is waking. Get inside, shut the core down before the timer runs out, then clear the ship.', biome: ['glen'] },
  spire: { name: 'The Drowned Spire', brief: 'The sea has drawn back. Go in, find the Undertow, and turn the sky back on.', biome: ['spire'] },
};
// what each kind of battlefield is called, and what it adds to a place name
export const BIOMES = { town: ['Town streets', ''], harbour: ['Harbour', ' Harbour'], glen: ['Open glen', ''], spire: ['Sea bed', ''], castle: ['Ruined castle', ' Castle'], fair: ['Seafront funfair', ' Fair'], station: ['Railway station', ' Station'], rig: ['Sea platform', ' Platform'] };
// Murk ships by size: name, hull half-length and half-width in cells, map width and height, how much there is to salvage
export const SHIPS = { 1: { name: 'Dart', rx: 6.5, ry: 5, w: 34, h: 36, loot: 2 }, 2: { name: 'Trawler', rx: 9.5, ry: 7, w: 36, h: 40, loot: 2.6 }, 3: { name: 'Leviathan', rx: 13.5, ry: 8.5, w: 40, h: 44, loot: 3.4 } };
