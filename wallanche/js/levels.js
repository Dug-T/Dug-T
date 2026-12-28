// The levels. land: shapes in order, later ones on top (see outline in sim.js): rect x y w h, circ x y r, hill [points] (bottom), poly [points];
// materials e earth, s steel, - hole. start: x, y, direction. exit: x, y. gap: ticks between Wallys. need: how many must get home;
// best: how many it takes for three pairs of specs. real: which one out of the copier is Wally Man (counted from 0).
// Every level must have a winning set of orders in test/solve.mjs.
export const WORLDS = [
  { name: 'The Glen', theme: 'glen', blurb: 'Hills, heather and a photocopier in the sky.' },
  { name: 'The Close', theme: 'close', blurb: 'Tenements, drizzle and long drops.' },
  { name: 'The Cludgie', theme: 'cludgie', blurb: 'Under the city. Do not touch the green stuff.' },
  { name: 'The Lab', theme: 'lab', blurb: 'Where the lasers live.' },
];
export const LEVELS = [
  // ---------- The Glen ----------
  { name: 'Dig In', hint: 'The exit is underneath them. Pick the Spade, then pick a Wally.', w: 640, n: 10, need: 5, best: 10, gap: 34, time: 150, start: [150, 80], exit: [500, 240], skills: { spade: 5 },
    land: [['hill', 'e', [0, 230, 120, 240, 640, 240]], ['hill', 'e', [70, 160, 200, 166, 330, 158, 470, 168, 570, 162], 188], ['rect', 'e', 50, 110, 26, 78], ['rect', 'e', 564, 110, 26, 78], ['rect', 'e', 0, 170, 14, 80], ['rect', 'e', 626, 170, 14, 80]] },
  { name: 'Mind the Gap', hint: 'Pick the Brickie, then a Wally right at the edge. He builds the way he is facing.', w: 760, n: 10, need: 6, best: 10, gap: 60, time: 180, start: [90, 150], exit: [660, 210], water: 338, skills: { brick: 4, bouncer: 1 }, shouts: 1,
    land: [['hill', 'e', [0, 210, 120, 218, 380, 214]], ['hill', 'e', [440, 206, 560, 214, 660, 210, 760, 204]], ['rect', 'e', 0, 120, 12, 100]] },
  { name: 'Heid First', hint: 'Wait until he is right up against the wall, then give him the Heidbutt.', w: 800, n: 12, need: 8, best: 12, gap: 34, time: 150, start: [100, 150], exit: [710, 230], skills: { butt: 3 },
    land: [['hill', 'e', [0, 226, 140, 234, 330, 230, 800, 230]], ['hill', 'e', [330, 150, 350, 120, 385, 128, 392, 150], 232], ['poly', 'e', [520, 232, 524, 140, 545, 110, 570, 120, 580, 232]], ['rect', 'e', 0, 120, 14, 110]] },
  { name: 'Caped Crusaders', hint: 'It is a long way down. A cape each should do it.', w: 700, n: 10, need: 7, best: 10, gap: 60, time: 150, start: [90, 50], exit: [580, 300], skills: { cape: 10 },
    land: [['hill', 'e', [0, 300, 300, 306, 580, 300, 700, 296]], ['hill', 'e', [0, 118, 140, 122, 330, 126], 180], ['poly', 'e', [0, 170, 250, 178, 120, 230, 0, 260]], ['rect', 'e', 0, 60, 12, 70]] },
  // ---------- The Close ----------
  { name: 'About Turn', hint: 'No skills at all. Press the shout button, and every Wally near Wally Man turns round.', w: 720, n: 10, need: 8, best: 10, gap: 16, time: 90, real: 5, start: [330, 140], exit: [90, 220], water: 338, skills: {}, shouts: 1,
    land: [['rect', 'e', 0, 220, 600, 140], ['rect', 'e', 0, 110, 24, 110], ['rect', 'e', 680, 180, 40, 180]] },
  { name: 'Names Not Down', hint: 'A Bouncer holds the crowd. When the bridge is up, Wally Man\'s shout sends him off shift.', w: 860, n: 14, need: 10, best: 14, gap: 30, time: 220, start: [110, 130], exit: [770, 170], water: 338, skills: { bouncer: 1, brick: 3 }, shouts: 1,
    land: [['rect', 'e', 0, 210, 430, 150], ['rect', 'e', 0, 110, 24, 100], ['rect', 'e', 548, 170, 312, 190]] },
  { name: 'Sticky Situation', hint: 'Wally Man can climb over on his own. Then he needs to shout himself round and heidbutt his way back.', w: 760, n: 12, need: 8, best: 12, gap: 34, time: 200, start: [150, 170], exit: [640, 250], real: 0, skills: { mitts: 1, butt: 2 }, shouts: 2,
    land: [['rect', 'e', 0, 250, 760, 110], ['rect', 'e', 0, 0, 50, 250], ['rect', 'e', 400, 172, 54, 78], ['rect', 's', 400, 166, 54, 8], ['rect', 'e', 716, 120, 44, 130]] },
  { name: 'Under the Pavement', hint: 'The Pickaxe goes down at a slant, in under the steel.', w: 760, n: 14, need: 10, best: 14, gap: 30, time: 160, start: [110, 60], exit: [660, 280], skills: { pick: 2 },
    land: [['rect', 'e', 0, 130, 760, 230], ['rect', '-', 400, 200, 330, 80], ['rect', 's', 384, 156, 346, 20], ['rect', 'e', 0, 50, 24, 80], ['rect', 's', 560, 60, 40, 70]] },
  // ---------- The Cludgie ----------
  { name: 'Ring of Fire', hint: 'Stand a Bouncer beside the plug, then feed him the Vindaloo. Somebody has to.', w: 720, n: 12, need: 8, best: 11, gap: 32, time: 160, start: [160, 170], exit: [600, 250], skills: { bouncer: 2, curry: 3 },
    land: [['rect', 'e', 0, 60, 720, 300], ['rect', '-', 60, 120, 340, 130], ['rect', '-', 407, 150, 259, 100], ['rect', 's', 60, 280, 600, 14], ['rect', '-', 130, 0, 60, 130]] },
  { name: 'Inside Job', hint: 'Somebody has to climb up there, find a reason to come back, and dig his pals a way up.', w: 860, n: 14, need: 10, best: 14, gap: 30, time: 260, start: [130, 170], exit: [760, 130], skills: { mitts: 1, pick: 2, butt: 1 },
    land: [['rect', 'e', 0, 250, 860, 110], ['hill', 'e', [180, 250, 270, 238, 310, 238]], ['rect', 's', 40, 256, 520, 12], ['rect', 'e', 0, 0, 40, 250], ['rect', 'e', 300, 130, 560, 130], ['rect', 'e', 606, 72, 26, 60], ['rect', 's', 576, 64, 60, 9]] },
  { name: 'Stairway to Specs', hint: 'Two flights of steps over the green stuff, then a door that is not a door.', w: 860, n: 16, need: 12, best: 16, gap: 28, time: 260, start: [110, 200], exit: [760, 228], water: 338, skills: { bouncer: 1, brick: 3, butt: 1 }, shouts: 1,
    land: [['rect', 'e', 0, 284, 370, 76], ['rect', 'e', 0, 150, 26, 134], ['rect', 'e', 486, 228, 374, 132], ['rect', 'e', 600, 130, 40, 98], ['rect', 'e', 440, 0, 420, 60], ['rect', 'e', 600, 50, 40, 90]] },
  { name: 'Steel Yourself', hint: 'You cannot dig through steel. Look for the soft bits.', w: 720, n: 16, need: 12, best: 16, gap: 24, time: 200, start: [120, 50], exit: [600, 286], skills: { spade: 2 },
    land: [['rect', 'e', 0, 286, 720, 74], ['rect', 's', 40, 122, 640, 14], ['rect', 'e', 420, 122, 40, 14], ['rect', 's', 40, 204, 640, 14], ['rect', 'e', 190, 204, 40, 14], ['rect', 'e', 0, 40, 40, 250], ['rect', 'e', 680, 40, 40, 250]] },
  // ---------- The Lab ----------
  { name: 'Laser Eye Surgery', hint: 'The laser takes one Wally at a time. Go over the first, and under the second.', w: 960, n: 14, need: 10, best: 14, gap: 30, time: 240, start: [100, 120], exit: [860, 278], skills: { bouncer: 1, brick: 2, spade: 1 }, shouts: 1, traps: [{ x: 390, y: 200 }, { x: 720, y: 200 }],
    land: [['rect', 'e', 0, 200, 960, 160], ['rect', 'e', 0, 90, 24, 110], ['rect', 's', 930, 60, 30, 140], ['rect', '-', 520, 228, 400, 50], ['rect', 's', 680, 206, 240, 12]] },
  { name: 'One Cape Between Us', hint: 'One floats down. The rest need something softer to land on.', w: 760, n: 14, need: 10, best: 14, gap: 30, time: 300, start: [90, 40], exit: [650, 262], skills: { cape: 1, bouncer: 1, brick: 4, butt: 1 }, shouts: 1,
    land: [['rect', 'e', 0, 262, 760, 98], ['rect', 'e', 0, 104, 300, 170], ['rect', 's', 270, 104, 30, 158], ['rect', 'e', 0, 20, 20, 90], ['rect', 'e', 566, 200, 26, 66], ['rect', 's', 540, 192, 52, 9], ['rect', 's', 730, 100, 30, 162]] },
  { name: 'Under the Counter', hint: 'That steel goes deep, but not all the way. Slant down, then heid straight along.', w: 840, n: 16, need: 12, best: 16, gap: 28, time: 220, start: [80, 80], exit: [740, 250], skills: { pick: 2, butt: 2 },
    land: [['rect', 'e', 0, 160, 840, 200], ['rect', '-', 480, 60, 360, 190], ['rect', 's', 390, 40, 32, 190], ['rect', 'e', 0, 60, 20, 100], ['rect', 's', 810, 60, 30, 190]] },
  { name: 'Wallanche', hint: 'Forty of them. All the skills. Good luck, pal.', w: 1440, n: 40, need: 30, best: 40, gap: 14, time: 360, start: [110, 120], exit: [1340, 320], water: 338, skills: { mitts: 2, cape: 2, curry: 2, bouncer: 2, brick: 4, butt: 3, pick: 2, spade: 1 }, shouts: 2, traps: [{ x: 860, y: 180 }],
    land: [['rect', 'e', 0, 200, 350, 160], ['rect', 'e', 0, 90, 24, 110], ['rect', 'e', 452, 180, 988, 180], ['rect', 'e', 570, 90, 36, 92], ['rect', '-', 920, 236, 490, 84], ['rect', 's', 900, 196, 510, 14], ['rect', 'e', 1130, 230, 34, 90], ['rect', 's', 1000, 60, 60, 124]] },
];
LEVELS.forEach((l, i) => { l.i = i; l.world = Math.floor(i / 4); l.theme = WORLDS[l.world].theme; });
