// Medals, badges, and words for speeds.
export const MEDALS = [['Gold', 1.06, '#ffd21f'], ['Silver', 1.17, '#d3dae2'], ['Bronze', 1.34, '#d08a4e']];
// Measured against the robot's time on that stage
export const medal = (time, par) => { const i = MEDALS.findIndex((m) => time <= par * m[1]); return i < 0 ? null : i; };
export const BADGES = {
  first: ['Aff the Mark', 'Finish any stage'], clean: ['Not a Scratch', 'Finish a stage with no damage'], gold: ['Heid o the Class', 'Win a gold medal'], allgold: ['Midas Touch', 'Gold on every stage'], air: ['Look, Nae Wheels', 'Spend 3 seconds in the air on one stage'], fast: ['Ower Fast', 'Reach 200 km/h (124 mph)'],
  sheep: ['Counting Sheep', 'Bump into 10 sheep, all told. They are fine'], wreck: ['Hingin Thegither', 'Finish with the car over 85% bashed'], night: ['Creature o the Night', 'Finish the Mirk Wood, Stormy Heid and the Merry Dancers'], rain: ['Drookit', 'Finish both wet stages'], jet: ['Up, Up and Away', 'Use the jet for 5 seconds on one stage'], cup: ['Pit Oot the Bunting', 'Win a rally'], cups: ['The Big Yin', 'Win every rally'],   van: ['Salt n Sauce', 'Finish a stage in the chip van'], tractor: ['Get Aff Ma Land', 'Finish first in the tractor'],
  trike: ['Three on ma Wagon', 'Lose a wheel'], boom: ['Whit Wis That', 'Blow up an engine'],
  online: ['Good Company', 'Finish a race online'], birds: ['Craw Bother', 'Finish the Mirk Wood without going back on the road'], board: ['On the Board', 'Send a time to the world board'], daily: ['Every Day\'s a Stage Day', 'Finish a stage of the day'],
};
export const speed = (v, mph) => Math.round(v * (mph ? 2.23694 : 3.6));
