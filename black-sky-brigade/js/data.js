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
  // tier 2: arc guns, built from salvage
  arcRifle: { name: 'Stormlight Rifle', type: 'rifle', tier: 2, dmg: [5, 7], crit: 12, aim: 3, clip: 4, ap: 2, range: 'mid', snd: 'arc', fx: 'arc', burst: 2, desc: 'Throws a bolt of tame lightning.' },
  arcShotgun: { name: 'Thunderclap', type: 'shotgun', tier: 2, dmg: [7, 11], crit: 25, aim: 5, clip: 3, ap: 2, range: 'short', snd: 'arcbig', fx: 'arc', burst: 1, desc: 'A close-range wall of electricity.' },
  arcSniper: { name: 'Skewer', type: 'sniper', tier: 2, dmg: [7, 10], crit: 30, aim: 8, clip: 3, ap: 2, range: 'long', snd: 'arcbig', fx: 'arc', burst: 1, desc: 'One long, thin, very final bolt.' },
  arcHeavy: { name: 'Dynamo', type: 'heavy', tier: 2, dmg: [6, 8], crit: 8, aim: -3, clip: 4, ap: 2, range: 'mid', snd: 'arc', fx: 'arc', burst: 5, shred: 2, desc: 'Spins up like a power station.' },
  arcPistol: { name: 'Sparkler', type: 'pistol', tier: 2, dmg: [3, 5], crit: 8, aim: 8, clip: 99, ap: 1, range: 'short2', snd: 'arc', fx: 'arc', burst: 1, desc: 'Pocket-sized storm.' },
  // tier 3: glimmer guns
  glimRifle: { name: 'Daybreak Rifle', type: 'rifle', tier: 3, dmg: [7, 10], crit: 15, aim: 6, clip: 5, ap: 2, range: 'mid', snd: 'glim', fx: 'glim', burst: 3, desc: 'Fires bottled sunrise. The Murk hate it.' },
  glimShotgun: { name: 'Solar Flare', type: 'shotgun', tier: 3, dmg: [10, 15], crit: 30, aim: 8, clip: 3, ap: 2, range: 'short', snd: 'glimbig', fx: 'glim', burst: 1, desc: 'Stand well back. Then step forward.' },
  glimSniper: { name: 'First Light', type: 'sniper', tier: 3, dmg: [10, 14], crit: 35, aim: 12, clip: 3, ap: 2, range: 'long', snd: 'glimbig', fx: 'glim', burst: 1, desc: 'The last thing a Stilter sees.' },
  glimHeavy: { name: 'High Noon', type: 'heavy', tier: 3, dmg: [9, 12], crit: 10, aim: 0, clip: 5, ap: 2, range: 'mid', snd: 'glim', fx: 'glim', burst: 6, shred: 3, desc: 'Eight barrels of daylight.' },
  glimPistol: { name: 'Matchstick', type: 'pistol', tier: 3, dmg: [5, 7], crit: 10, aim: 10, clip: 99, ap: 1, range: 'short2', snd: 'glim', fx: 'glim', burst: 1, desc: 'Small. Bright. Rude.' },
  // the Murk's own
  thorn: { name: 'Thorn-caster', dmg: [2, 4], crit: 8, aim: 0, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 2 },
  thorn2: { name: 'Barbed Caster', dmg: [4, 6], crit: 10, aim: 3, clip: 99, ap: 2, range: 'mid', snd: 'thorn', fx: 'thorn', burst: 3 },
  claw: { name: 'Pincers', dmg: [3, 5], crit: 10, aim: 15, clip: 99, ap: 1, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  maul: { name: 'Long Arms', dmg: [5, 7], crit: 12, aim: 12, clip: 99, ap: 2, melee: true, snd: 'slash', fx: 'melee', burst: 1 },
  dazzle: { name: 'Lure Light', dmg: [2, 3], crit: 0, aim: 5, clip: 99, ap: 2, range: 'mid', snd: 'dazzle', fx: 'dazzle', burst: 1 },
  lance: { name: 'Eye Lance', dmg: [5, 7], crit: 20, aim: 6, clip: 99, ap: 3, range: 'long', snd: 'lance', fx: 'lance', burst: 1 },
  spit: { name: 'Brine Spit', dmg: [4, 6], crit: 5, aim: 5, clip: 99, ap: 2, range: 'mid', snd: 'spit', fx: 'spit', burst: 1 },
  tide: { name: 'Riptide', dmg: [6, 8], crit: 12, aim: 8, clip: 99, ap: 1, range: 'mid', snd: 'lance', fx: 'lance', burst: 1 },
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
  tonic: { name: 'Lighthouse Tonic', use: 'self', ap: 0, n: 1, icon: '♦', desc: 'Free to use: two more action points this turn. Tastes of engine oil and honey.' },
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
  wally: { name: 'Hero', icon: 'W', guns: ['rifle', 'shotgun'], start: ['smash'], tree: [['rally', 'thick'], ['closeup', 'steady'], ['second', 'cape'], ['shrug', 'vulture'], ['mighty', 'quick']] },
  breacher: { name: 'Breacher', icon: '⟁', guns: ['shotgun', 'rifle'], start: ['dash'], tree: [['closeup', 'thick'], ['light', 'lowdown'], ['second', 'shrug'], ['vulture', 'quick'], ['mighty', 'reflex']] },
  marksman: { name: 'Marksman', icon: '⌖', guns: ['sniper'], start: ['deadeye'], tree: [['steady', 'light'], ['vulture', 'watchful'], ['lowdown', 'quick'], ['ghost', 'reflex'], ['chain', 'mighty']] },
  gunner: { name: 'Gunner', icon: '≣', guns: ['heavy'], start: ['pin'], tree: [['rocket', 'thick'], ['steady', 'shrug'], ['second', 'watchful'], ['vulture', 'rocket2'], ['mighty', 'reflex']] },
  sapper: { name: 'Sapper', icon: '⚙', guns: ['rifle', 'shotgun'], start: ['barricade'], tree: [['bombs', 'sentry'], ['light', 'thick'], ['lowdown', 'quick'], ['bigbang', 'watchful'], ['shrug', 'reflex']] },
  medic: { name: 'Medic', icon: '✚', guns: ['rifle', 'shotgun'], start: ['fieldkit'], tree: [['surgeon', 'light'], ['flare', 'steady'], ['lowdown', 'thick'], ['rally', 'watchful'], ['shrug', 'quick']] },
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
  undertow: { name: 'The Undertow', hp: 42, aim: 74, def: 5, stride: 4, armour: 2, weapon: 'tide', nerve: 100, xp: 100, big: true, desc: 'The voice behind the black sky.' },
};

// ---------- research: `days` of work for 5 boffins ----------
export const RESEARCH = {
  murk: { name: 'Murk Anatomy', days: 4, need: [], cost: { body: 2 }, icon: '🜏', desc: 'Cut one open and see what makes it glow.', done: 'Their blood holds the same light as their ships. The boffins call it Glimmer. Everyone does 1 more damage to Skitters and Huskers.' },
  salvage: { name: 'Black Metal', days: 4, need: [], cost: { metal: 8 }, icon: '⛭', desc: 'The hull of their pods is lighter than tin and harder than steel.', done: 'The workshop can now work black metal: Shell Plates and Arc Bombs.' },
  nets: { name: 'Creel Nets', days: 3, need: ['murk'], cost: { money: 40 }, icon: '⌗', desc: 'You learn more from one that is still cross.', done: 'The workshop can build Creel Nets to take wounded aliens alive.' },
  midges: { name: 'Biting Research', days: 3, need: ['murk'], cost: { money: 25 }, icon: '⁂', desc: 'Dr Orr noticed the Skitters avoid the loch in the evenings.', done: 'The workshop can bottle Highland midges.' },
  plate: { name: 'Barnacle Plate', days: 6, need: ['salvage'], cost: { metal: 15 }, icon: '▣', desc: 'Armour that grows back overnight.', done: 'The workshop can build Barnacle Plate.' },
  arc: { name: 'Arc Weapons', days: 7, need: ['salvage'], cost: { metal: 12, glim: 4 }, icon: '⚡', desc: 'Their pods run on tame lightning. Point it the other way.', done: 'The workshop can build the Stormlight Rifle, Thunderclap and Sparkler.' },
  arc2: { name: 'Heavy Arc Weapons', days: 6, need: ['arc'], cost: { metal: 18, glim: 6 }, icon: '⚡', desc: 'The same, but bigger.', done: 'The workshop can build the Skewer and the Dynamo.' },
  tonic: { name: 'Lighthouse Tonic', days: 4, need: ['murk'], cost: { glim: 4 }, icon: '♦', desc: 'The night watch swear by it.', done: 'The workshop can brew Lighthouse Tonic.' },
  talk: { name: 'Question a Prisoner', days: 5, need: ['nets'], cost: { live: 1 }, icon: '☊', desc: 'Needs an alien caught alive and a Holding Tank.', facility: 'tank', done: 'It sang one note for nine hours. The note is a direction. We know the black sky has a centre.' },
  glim: { name: 'Glimmer Weapons', days: 10, need: ['arc2', 'talk'], cost: { metal: 25, glim: 20 }, icon: '☀', desc: 'Their own light, focused.', done: 'The workshop can build the Daybreak Rifle, Solar Flare and Matchstick.' },
  glim2: { name: 'Heavy Glimmer Weapons', days: 8, need: ['glim'], cost: { metal: 25, glim: 25 }, icon: '☀', desc: 'Stand back.', done: 'The workshop can build First Light and High Noon.' },
  weave: { name: 'Tidewoven Suits', days: 9, need: ['plate', 'talk'], cost: { metal: 20, glim: 15 }, icon: '≋', desc: 'Living cloth. Do not tumble dry.', done: 'The workshop can build Tidewoven Suits.' },
  kestrel: { name: 'Arc Cannon for the Kestrel', days: 6, need: ['arc'], cost: { metal: 15, glim: 5 }, icon: '✈', desc: 'Give our interceptor something better than harsh language.', done: 'The Kestrel does twice the damage in the air.' },
  spire: { name: 'The Drowned Spire', days: 8, need: ['talk', 'arc2'], cost: { glim: 20 }, icon: '▲', desc: 'Follow the note to where it started.', done: 'Found it: a spire on the sea bed, forty miles out, holding up the black sky. The final mission is on the radar whenever you are ready.' },
};
// ---------- the workshop: `work` is days for 5 engineers ----------
export const BUILDS = {
  shotgun: { kind: 'weapon', work: 1, cost: { money: 40 } }, longrifle: { kind: 'weapon', work: 1, cost: { money: 45 } }, lmg: { kind: 'weapon', work: 1, cost: { money: 50 } },
  frag: { kind: 'item', work: 1, cost: { money: 12 } }, medkit: { kind: 'item', work: 1, cost: { money: 20 } },
  midges: { kind: 'item', work: 1, need: 'midges', cost: { money: 15, body: 1 } },
  net: { kind: 'item', work: 1, need: 'nets', cost: { money: 25, metal: 2 } },
  plates: { kind: 'item', work: 2, need: 'salvage', cost: { money: 30, metal: 4 } },
  arcbomb: { kind: 'item', work: 2, need: 'salvage', cost: { money: 25, metal: 4, glim: 1 } },
  tonic: { kind: 'item', work: 1, need: 'tonic', cost: { money: 20, glim: 2 } },
  barnacle: { kind: 'armour', work: 3, need: 'plate', cost: { money: 50, metal: 8 } },
  tidewoven: { kind: 'armour', work: 4, need: 'weave', cost: { money: 90, metal: 10, glim: 8 } },
  arcRifle: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 60, metal: 8, glim: 2 } }, arcShotgun: { kind: 'weapon', work: 3, need: 'arc', cost: { money: 60, metal: 8, glim: 2 } }, arcPistol: { kind: 'weapon', work: 2, need: 'arc', cost: { money: 30, metal: 4, glim: 1 } },
  arcSniper: { kind: 'weapon', work: 4, need: 'arc2', cost: { money: 75, metal: 10, glim: 4 } }, arcHeavy: { kind: 'weapon', work: 4, need: 'arc2', cost: { money: 75, metal: 12, glim: 3 } },
  glimRifle: { kind: 'weapon', work: 5, need: 'glim', cost: { money: 100, metal: 12, glim: 10 } }, glimShotgun: { kind: 'weapon', work: 5, need: 'glim', cost: { money: 100, metal: 12, glim: 10 } }, glimPistol: { kind: 'weapon', work: 3, need: 'glim', cost: { money: 50, metal: 6, glim: 5 } },
  glimSniper: { kind: 'weapon', work: 6, need: 'glim2', cost: { money: 120, metal: 14, glim: 14 } }, glimHeavy: { kind: 'weapon', work: 6, need: 'glim2', cost: { money: 120, metal: 16, glim: 12 } },
};
// ---------- the island ----------
export const FACILITIES = {
  light: { name: 'Lighthouse', room: 'ops', base: true, power: 0, desc: 'Operations: the radar, the calendar and every mission.' },
  hangar: { name: 'Hangar', room: 'hangar', base: true, power: 0, desc: 'Home of the Gannet, which carries the squad, and the Kestrel, which shoots things down.' },
  bunks: { name: 'Bunkhouse', room: 'barracks', base: true, power: 0, desc: 'Recruit, train, dress and arm your soldiers.' },
  lab: { name: 'Laboratory', room: 'lab', base: true, power: 0, desc: 'Boffins turn dead aliens into good ideas.' },
  shop: { name: 'Workshop', room: 'workshop', base: true, power: 0, desc: 'Engineers turn good ideas into guns.' },
  store: { name: 'Quayside Store', room: 'store', base: true, power: 0, desc: 'Buy guns and kit, and sell what the Murk leave behind.' },
  sick: { name: 'Sick Bay', cost: 90, days: 5, power: 2, desc: 'Wounds heal twice as fast.' },
  turbine: { name: 'Wind Turbine', cost: 60, days: 4, power: -5, many: 3, desc: '5 more power for the island.' },
  mast: { name: 'Listening Mast', cost: 110, days: 6, power: 2, desc: 'Earlier warning: missions wait 2 days longer, and dread rises more slowly.' },
  drill: { name: 'Drill Hall', cost: 120, days: 6, power: 2, desc: 'A squad of six instead of five, and recruits arrive as Privates.' },
  tank: { name: 'Holding Tank', cost: 100, days: 5, power: 3, need: 'nets', desc: 'Somewhere to keep an alien that is still alive.' },
  lab2: { name: 'Cold Lab', cost: 130, days: 7, power: 3, desc: 'Research is 30% faster.' },
  forge: { name: 'Black Forge', cost: 130, days: 7, power: 3, need: 'salvage', desc: 'Everything takes a third less black metal and work.' },
};
export const SECTORS = [
  { id: 'north', name: 'The Northern Isles', a: 0 }, { id: 'east', name: 'The East Coast', a: 72 }, { id: 'south', name: 'The Borders', a: 144 }, { id: 'west', name: 'The West Coast', a: 216 }, { id: 'glens', name: 'The Glens', a: 288 },
];
export const TOWNS = { north: ['Skarvoe', 'Hamnay', 'Stromkirk'], east: ['Kirkhaven', 'Portcullen', 'Inverbrack'], south: ['Langholmbrae', 'Mirkside', 'Tweedfoot'], west: ['Lochgarve', 'Port Selkie', 'Arnish'], glens: ['Kinlochbeg', 'Strathmirk', 'Glen Dreich'] };
export const MISSIONS = {
  clear: { name: 'Murk Landing', brief: 'Pods are down in the streets. Clear every last one.', biome: ['town', 'harbour'] },
  rescue: { name: 'Neighbours in Danger', brief: 'People are trapped. Reach them and send them to the Gannet. Beware: one of them may not be a person.', biome: ['town', 'harbour'] },
  device: { name: 'Black Beacon', brief: 'The Murk have planted a beacon. Shut it down before the timer runs out, then clear the area.', biome: ['town', 'harbour', 'glen'] },
  crash: { name: 'Fallen Pod', brief: 'The Kestrel brought one down. Secure the wreck: plenty of black metal and Glimmer inside.', biome: ['glen'] },
  spire: { name: 'The Drowned Spire', brief: 'The sea has drawn back. Go in, find the Undertow, and turn the sky back on.', biome: ['spire'] },
};
