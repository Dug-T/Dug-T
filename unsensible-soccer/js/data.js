// Teams, pitches and formations. Every club and player here is made up.
const T = (name, short, shirt, shorts, trim, hat, rating) => ({ name, short, shirt, shorts, trim, hat, rating });

export const TEAMS = [
  T('Wallyman Wanderers', 'WAL', '#e8402c', '#f4f0e0', '#ffd23e', 'bobble', 5),
  T('Glen Bogle Thistle', 'GLB', '#5b3fa8', '#241a4a', '#8fe06a', 'tam', 4),
  T('Porridge Athletic', 'POR', '#f0dca8', '#7a4a24', '#7a4a24', 'chef', 3),
  T('Real Mince', 'MIN', '#f6f6f6', '#c03a5a', '#c03a5a', 'bowler', 5),
  T('Inter Net', 'NET', '#18b0c8', '#10203c', '#e8ff5a', 'cap', 4),
  T('Dynamo Kettle', 'KET', '#ff8a1c', '#30303a', '#d8d8e8', 'cone', 3),
  T('Fjord Focus', 'FJO', '#2f62d8', '#f0f0f0', '#e0b050', 'horns', 4),
  T('Sporting Chance', 'SPO', '#38b048', '#f4f4f4', '#f4e03c', 'party', 3),
  T('Haddock Rovers', 'HAD', '#8fa8b8', '#28465c', '#ff7a5a', 'bucket', 2),
  T('Partick Whistle', 'WHI', '#ffd428', '#c02828', '#c02828', 'cap', 2),
  T('Lokomotiv Trolley', 'TRO', '#a01c30', '#a01c30', '#c8c8d0', 'bowler', 4),
  T('Boca Loca', 'BOC', '#183a8c', '#ffcf30', '#ffcf30', 'party', 5),
  T('Queen of the Sofa', 'SOF', '#f07ab8', '#5c2450', '#fff0f8', 'crown', 2),
  T('Bog Standard Liege', 'BOG', '#6a7a30', '#3a2c18', '#d8c878', 'bucket', 1),
  T('Atletico Biscuit', 'BIS', '#c88a48', '#fff0d0', '#4a2a14', 'chef', 3),
  T('Accrington Stairlift', 'STA', '#40d0a0', '#204840', '#ffffff', 'tam', 1),
];

const NAMES = ('McWobble,Haddock,Pudding,Splott,Crumpet,Gubbins,Wimple,Nettles,Fankle,Bampot,Dribbleton,Sprocket,Tuftie,' +
  'Clootie,Oxter,Noggin,Biscuit,Pickle,Wheesht,Trundle,Bunion,Scunner,Plimsoll,Custard,Doodah,Haverhill,Mugwump,Neep,' +
  'Skelf,Turnip,Vole,Wibbly,Yoghurt,Zebedoo,Blether,Clarty,Drookit,Eejit,Flannel,Girn,Hiccup,Jobsworth,Kerfuffle,' +
  'Lugworm,Muckle,Nincom,Oatcake,Poultice,Quibble,Rumpus,Stoater,Teacosy,Umbrage,Wellie,Brolly,Shoogle').split(',');

export function squad(ti) {
  const out = [];
  for (let i = 0; i < 11; i++) out.push('ABCDEFGHJKLMNPRSTW'[(ti * 7 + i * 5) % 18] + '. ' + NAMES[(ti * 11 + i * 5) % NAMES.length]);
  return out;
}

// [how far up the pitch 0..1, across -1..1]
export const FORMATIONS = {
  '4-4-2': [[.2, -.75], [.16, -.27], [.16, .27], [.2, .75], [.46, -.78], [.42, -.26], [.42, .26], [.46, .78], [.72, -.27], [.72, .27]],
  '4-3-3': [[.2, -.75], [.16, -.27], [.16, .27], [.2, .75], [.44, -.5], [.4, 0], [.44, .5], [.72, -.7], [.75, 0], [.72, .7]],
  '3-5-2': [[.17, -.5], [.14, 0], [.17, .5], [.46, -.85], [.42, -.42], [.36, 0], [.42, .42], [.46, .85], [.72, -.27], [.72, .27]],
  '5-3-2': [[.24, -.85], [.17, -.42], [.13, 0], [.17, .42], [.24, .85], [.44, -.5], [.42, 0], [.44, .5], [.71, -.27], [.71, .27]],
  '1-1-8': [[.15, 0], [.36, 0], [.6, -.85], [.6, -.45], [.6, 0], [.6, .45], [.76, -.6], [.76, -.2], [.76, .2], [.76, .6]],
};

// roll/drag slow a rolling ball, bounce is how lively it is, grip is how fast players turn.
export const PITCHES = [
  { name: 'PROPER GRASS', roll: 28, drag: .55, bounce: .58, grip: 13, a: '#3f9a4e', b: '#47a656', line: '#e8f8e0', speck: '#37894a' },
  { name: 'THE BOG', roll: 62, drag: .85, bounce: .3, grip: 9, a: '#6b6b34', b: '#73703a', line: '#d8d4b0', speck: '#55452a', rain: true },
  { name: 'SNOW DAY', roll: 14, drag: .32, bounce: .45, grip: 4, a: '#d3e2ee', b: '#dfecf5', line: '#e0503c', speck: '#b9cddd', snow: true },
  { name: 'THE BEACH', roll: 50, drag: .8, bounce: .35, grip: 10, a: '#e2c27a', b: '#e8ca86', line: '#8a5a30', speck: '#cfa95e' },
  { name: 'CAR PARK', roll: 16, drag: .4, bounce: .78, grip: 15, a: '#5a5c66', b: '#5f616c', line: '#f4d23c', speck: '#4c4e58' },
];
