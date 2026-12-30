// What to tell somebody the first time they open the game after it has changed. Newest first, in a player's words, three or four short lines each.
// Every update adds one here; test/news.mjs fails if the version being released has none.
export const NEWS = [
  ['2.2', ['Doors, bonnets and boot lids work loose, flap about and tear off', 'Windscreens and windows crack', 'This page: what is new, the first time you play after an update']],
  ['2.1', ['The car crumples where you hit it, and more bits fall off', 'Hit a corner hard enough and you lose the wheel. You can limp on without it', 'Overheat the engine and it blows. A wrecked car breaks down, and the repair costs 30 seconds']],
  ['2.0', ['Cars in online races crash into each other properly, and no longer pass straight through']],
  ['1.9', ['Steering with a thumb is about three times quicker to answer']],
  ['1.8', ['Manual gears, if you want them, in Options', 'Pick how wide the view is, in Options or from pause']],
  ['1.7', ['Five new stages and four new rallies', 'Fields of real grass, and mountains', 'Vote to start an online race']],
];
const num = (v) => { const m = /^(\d+)\.(\d+)$/.exec(v || ''); return m ? m[1] * 1000 + +m[2] : 0; };
// Everything since the version somebody last saw, but no more than three of them: it is a game, not homework
export const since = (seen, now) => NEWS.filter(([v]) => num(v) > num(seen) && num(v) <= num(now)).slice(0, 3);
