// Words and numbers: the neighbours, the job ladder, what happens on nights out, goals and patter.
// Everybody in this game is an adult; keep it that way (each neighbour's age is shown on screen).
export const NEEDS = [ // name, icon, what is lost each game minute
  ['hunger', '🍔', 0.11, 'Hunger'], ['energy', '⚡', 0.082, 'Energy'], ['bladder', '🚽', 0.15, 'Bladder'],
  ['hygiene', '🧼', 0.065, 'Hygiene'], ['fun', '🎉', 0.1, 'Fun'], ['social', '💬', 0.07, 'Social'],
];
export const SKILLS = { cooking: 'Cooking', charm: 'Charm', fitness: 'Fitness', handy: 'Handiness', heroics: 'Heroics' };

export const FOLK = {
  senga: { name: 'Senga McPhee', age: 58, bio: 'Lives next door. Has seen everything you have ever done, through the blinds.', likes: ['gossip', 'moan'], hates: ['joke'], look: { top: 0xb04a78, pants: 0x3a3550, skin: 0xeec3aa, hair: 0xa9a4b4, style: 'perm', waist: 0.21, specs: true, eyes: 0x5b7f94, shoes: 0x7a5a6a }, size: 0.93, pitch: 1.35 },
  tam: { name: 'Big Tam Docherty', age: 45, bio: 'Landlord of The Blind Badger. Bars people for a living and enjoys his work.', likes: ['joke', 'moan'], hates: ['brag'], look: { top: 0x2c5c3c, pants: 0x2b2b30, skin: 0xe8b08e, hair: 0x7a3a1a, style: 'bald', beard: 2, bare: true, waist: 0.235 }, size: 1.07, pitch: 0.62 },
  morag: { name: 'Morag Flint', age: 41, bio: 'Optician. Can tell your prescription from forty feet and is appalled by it.', likes: ['brag', 'deep'], hates: ['gossip'], love: true, look: { top: 0x1f7a80, pants: 0x20242e, skin: 0xf2cdb6, hair: 0x9a2f16, style: 'long', waist: 0.165, specs: true, eyes: 0x3f8a5a, lips: 0xb8333c }, size: 0.96, pitch: 1.15 },
  dario: { name: 'Dario Vance', age: 38, bio: 'Personal trainer. Calls everybody "champ", including the priest.', likes: ['brag', 'gossip'], hates: ['moan'], love: true, look: { top: 0xe08a1e, pants: 0x25272d, skin: 0xb87a52, hair: 0x17120f, style: 'quiff', beard: 1, bare: true }, size: 1.03, pitch: 0.85 },
  priya: { name: 'Priya Nair', age: 36, bio: 'Tattooist. Deadpan. Once inked a spelling mistake on a judge, on purpose.', likes: ['joke', 'deep'], hates: ['brag'], love: true, look: { top: 0x3b2456, pants: 0x17171c, skin: 0x9c6644, hair: 0x14101a, style: 'bun', waist: 0.165, bare: true, lips: 0x7a2038 }, size: 0.94, pitch: 1.1 },
  grimm: { name: 'Gordon Grimm, "The Contact Lens"', age: 44, bio: 'Your arch-nemesis. Lives at number 9. Still has your lawnmower.', likes: ['brag', 'deep'], hates: ['joke', 'gossip'], look: { top: 0x23262b, pants: 0x4a1f58, skin: 0xe6c4b2, hair: 0x1b1b20, style: 'slick', beard: 1, eyes: 0x7ad0ff }, size: 1.02, pitch: 0.75 },
};

// the hero's career. need: [skill, level] pairs to be promoted into the job
export const JOBS = [
  { name: 'Lens Wiper', pay: 60, need: [] },
  { name: 'Zero-Hours Sidekick', pay: 85, need: [['heroics', 1]] },
  { name: 'Lost Specs Finder', pay: 115, need: [['heroics', 2], ['charm', 1]] },
  { name: 'Neighbourhood Vigilante', pay: 155, need: [['heroics', 3], ['fitness', 2]] },
  { name: 'Certified Cape Wearer', pay: 210, need: [['heroics', 5], ['fitness', 3], ['charm', 2]] },
  { name: 'Regional Saviour', pay: 290, need: [['heroics', 6], ['fitness', 5], ['charm', 4]] },
  { name: 'Caped Specsaver, First Class', pay: 400, need: [['heroics', 8], ['fitness', 6], ['charm', 6]] },
];

// Things that happen when he goes out. o: [label, skill, how hard (0-10), good, bad]
// good/bad: [text, { money, fun, social, hygiene, energy, hunger, drunk, xp: {skill: n}, rel: {who: n} }]
export const SHIFTS = [
  { t: 'A builder has dropped his specs in wet concrete. He is using language you had to look up.', o: [['Reach in like a hero', 'heroics', 3, ['You haul them out. They are now load-bearing specs. He tips you anyway.', { money: 30, xp: { heroics: 1 }, hygiene: -15 }], ['You go in up to the elbow. The concrete goes off. They have to chisel you free.', { hygiene: -35, fun: -15 }]], ['Talk him into bifocals', 'charm', 3, ['He signs up for two pairs and a cleaning cloth. Commission, ya dancer!', { money: 45, xp: { charm: 1 } }], ['He tells you exactly where to put the bifocals.', { fun: -12 }]]] },
  { t: 'A hen party has tied the bride-to-be to a lamp post and lost the scissors.', o: [['Bite through the ribbon', 'fitness', 3, ['Free! They crown you Honorary Bridesmaid and give you the sash.', { fun: 22, social: 20, xp: { fitness: 1 } }], ['You chip a tooth. Somebody\'s auntie films it.', { fun: -15 }]], ['Give a safety talk', 'charm', 4, ['Against all odds, they listen. One of them cries.', { social: 18, xp: { charm: 1 } }], ['They boo you all the way to the taxi rank.', { social: -10, fun: -8 }]]] },
  { t: 'The Contact Lens is on the roof of the opticians with a bag of marbles and a grudge.', o: [['Climb up and have a square go', 'heroics', 5, ['You belt him with a sandwich board. The street cheers. He shouts that he will be back.', { money: 60, xp: { heroics: 2 }, rel: { grimm: -10 } }], ['Marbles. Marbles everywhere. You go down like a sack of tatties.', { energy: -20, fun: -15 }]], ['Ask if he is all right, actually', 'charm', 5, ['Turns out it is his birthday and nobody rang. You share a sausage roll.', { rel: { grimm: 18 }, xp: { charm: 2 }, social: 15 }], ['He is not all right. He throws a marble at your face.', { fun: -12 }]]] },
  { t: 'A gentleman has got his head stuck in the railings outside the bookies. He says it is a long story.', o: [['Butter him', 'handy', 2, ['He pops out like a cork. The story was not that long. It was mostly gin.', { money: 25, xp: { handy: 1 } }], ['Now he is stuck and buttery, and there are seagulls.', { hygiene: -15, fun: 6 }]], ['Bend the railings', 'fitness', 5, ['You bend solid iron. Even you look surprised.', { money: 40, xp: { fitness: 2 }, fun: 12 }], ['You bend your back instead.', { energy: -25 }]]] },
  { t: 'Your boss wants a "quick word" about the state of your cape.', o: [['Blag it', 'charm', 2, ['"It is distressed vintage." He asks where he can buy one.', { money: 20, xp: { charm: 1 } }], ['He sniffs it. Nobody speaks for a full minute.', { social: -10 }]], ['Tell him to shove it', 'heroics', 4, ['He respects that. Weirdly, everyone gets a biscuit.', { fun: 25 }], ['He docks you for the biscuit you had already eaten.', { money: -25 }]]] },
  { t: 'A runaway mobility scooter is doing thirty down the brae with a very calm pensioner aboard.', o: [['Leap on the back', 'fitness', 3, ['You bring it to a halt an inch from the canal. She calls you a "daft big lump". High praise.', { money: 35, xp: { heroics: 1, fitness: 1 } }], ['You both go in the canal. She does a better front crawl than you.', { hygiene: -30, energy: -10 }]], ['Fling your cape over the wheel', 'heroics', 4, ['It works. It should not have worked.', { money: 45, xp: { heroics: 2 } }], ['The cape goes under the wheel. You are still attached to the cape.', { energy: -20, hygiene: -20 }]]] },
  { t: 'A stag do has hired you as "the entertainment". You were told this was a rescue.', o: [['Do your best heroic poses', 'charm', 4, ['Standing ovation. The groom wants you as best man.', { money: 55, fun: 15, xp: { charm: 1 } }], ['Silence. Then one slow clap. Then the clap stops.', { fun: -20 }]], ['Drink them under the table', 'fitness', 4, ['Eleven men down. You are carried out on their shoulders, by nobody, because they are down.', { fun: 25, drunk: 45, money: 30 }], ['You wake up in a wheelie bin with a traffic cone and no regrets.', { drunk: 60, hygiene: -35, energy: -20 }]]] },
];
export const PUB = [
  { t: 'Karaoke night. The machine only has one song and it is nine minutes long.', o: [['Sing it. All of it.', 'charm', 3, ['Grown men weep. A woman throws a coaster at you, lovingly.', { fun: 30, social: 25, xp: { charm: 1 } }], ['You forget the words in minute two. There are seven minutes left.', { fun: -10, social: 5 }]], ['Heckle from the bar', 'heroics', 3, ['Your heckle gets a bigger laugh than the comedian ever has.', { fun: 22, social: 15 }], ['The singer is Big Tam\'s mum.', { rel: { tam: -12 }, social: -5 }]]] },
  { t: 'A stranger offers you a game of darts for fifty quid. He has brought his own darts. In a velvet case.', o: [['Take the bet (£50)', 'fitness', 5, ['Treble twenty. TREBLE TWENTY! He sells you the case.', { money: 50, fun: 30 }], ['You hit the dog\'s bowl, the jukebox and a man called Alan.', { money: -50, fun: -10 }]], ['Distract him with your cape', 'charm', 4, ['He misses the board entirely. Fifty quid, thank you, good night.', { money: 50, xp: { charm: 1 } }], ['He does not blink once. You begin to suspect he cannot.', { money: -50 }]]] },
  { t: 'Quiz night. The tiebreaker is about lenses. The whole pub turns to look at you.', o: [['Answer with confidence', 'heroics', 3, ['Correct! You win a meat raffle voucher and eternal glory.', { money: 40, fun: 20, social: 15 }], ['Wrong. In your own specialist subject. In that outfit.', { fun: -18, social: -5 }]], ['Buy the quizmaster a pint', 'charm', 3, ['What a coincidence, you win.', { money: 25, drunk: 10 }], ['He drinks it and fails you anyway.', { money: -5, fun: -5 }]]] },
  { t: 'There is a fight brewing over the last packet of scampi fries.', o: [['Step in between them', 'heroics', 4, ['You stare them both down. They apologise. You eat the scampi fries.', { hunger: 10, xp: { heroics: 1 }, rel: { tam: 8 } }], ['You take a stool to the ribs. It was a bar stool. It was occupied.', { energy: -20, fun: -10 }]], ['Start a sing-song', 'charm', 4, ['By the second chorus they are cuddling.', { social: 25, fun: 15, xp: { charm: 1 } }], ['Now they are both fighting you.', { energy: -20 }]]] },
];

export const GOALS = [
  { id: 'cook', t: 'Cook a proper meal on the cooker', win: 40 }, { id: 'phone', t: 'Phone a neighbour and invite them round', win: 40 },
  { id: 'work', t: 'Go out and do a hero shift', win: 50 }, { id: 'buy', t: 'Buy something in Buy mode', win: 50 },
  { id: 'pub', t: 'Have a night at The Blind Badger', win: 50 }, { id: 'hangover', t: 'Survive a hangover', win: 60 },
  { id: 'pal', t: 'Get someone to be a Good Pal (friendship 50)', win: 100 }, { id: 'promo', t: 'Get promoted', win: 100 },
  { id: 'date', t: 'Go on a date', win: 120 }, { id: 'fix', t: 'Repair something you broke', win: 80 },
  { id: 'feud', t: 'Win an argument with The Contact Lens', win: 120 }, { id: 'steady', t: 'Go steady with somebody', win: 200 },
  { id: 'job5', t: 'Become a Certified Cape Wearer', win: 300 }, { id: 'rich', t: 'Have £3,000 in the bank', win: 300 },
  { id: 'wed', t: 'Get married', win: 500 }, { id: 'top', t: 'Become Caped Specsaver, First Class', win: 1000 },
];

export const SAY = {
  greet: ['Awright, ya old bugger?', 'Come in, wipe yer feet!', 'Here he is. Or here you are. Whoever.', 'State of you! Come in!'],
  chat: ['So I says to him, "that\'s no a hamster!"', 'Weather\'s been pish, eh?', 'Prices! Have you seen the PRICE of a pie?', 'My knee knows when it\'s gonnae rain.'],
  joke: ['I\'d tell ye a joke about ma eyesight, but ye\'d no see the point.', 'Ma ex said I had tunnel vision. I didnae see it comin.', 'I went to a nudist beach. Left ma specs at home. Best day of everyone\'s life.', 'Whit\'s the difference between ma cape and ma love life? The cape gets washed.'],
  gossip: ['Never repeat this, but the vicar\'s been barred.', 'Her at number 12? THREE air fryers.', 'He telt her it was a business trip. In flip-flops!'],
  moan: ['Bin day. AGAIN. It\'s a bloody racket.', 'Everything\'s knackered and so am I.', 'They\'ve changed the biscuits. Bastards.'],
  brag: ['Saved a man from a revolving door once. Twice, technically.', 'This cape? Dry clean only, pal.', 'Twenty-twenty vision. With the specs. Obviously.'],
  deep: ['Do ye ever think the specs are wearin US?', 'We\'re all just blurry till somebody focuses on us.', 'I\'m no lonely. I\'m a limited edition.'],
  flirt: ['Are you a smudge? Cos I cannae get ye aff ma mind.', 'I took ma specs off and you were STILL gorgeous.', 'Is it warm in here or is it the polyester?', 'I\'d clean your lenses. Any day of the week.'],
  slag: ['Yer da sells specs at the car boot!', 'Away and bile yer heid!', 'I\'ve seen better faces on a clock, ya rocket!', 'You\'re a disgrace to that jumper!'],
  sorry: ['Look... I was being an arse.', 'Sorry, pal. That was the lager talkin.'],
  hug: ['Come here, ya big daftie.', 'Mind the cape!'],
  kiss: ['Hold on, oor specs are locked.', 'Mwah! Ya wee smasher.'],
  good: ['Ha! Brilliant!', 'Aye, too right!', 'You\'re a tonic, so ye are.', 'Oh, behave!', 'That\'s magic, that.'],
  bad: ['...Right.', 'Away ye go.', 'That\'s bang out of order.', 'Christ\'s sake, Wally.', 'I left the oven on. At my house. Bye.'],
  hungry: ['I could eat a scabby horse!', 'Ma stomach thinks ma throat\'s been cut.'], tired: ['I\'m done in. Pure done in.', 'Bed. BED!'], burst: ['I\'m burstin! Move!', 'Bladder like a water balloon here!'],
  minging: ['Whit\'s that smell? ...Oh, it\'s me.', 'Even ma cape\'s leaning away.'], bored: ['I\'m that bored I read the shampoo.', 'Somebody commit a crime, PLEASE.'], lonely: ['I talked to the kettle today.', 'Even the bailiffs don\'t visit.'],
  drunk: ['I bloody LOVE this lamp.', 'You\'re ma best pal, wall.', 'Whooo\'s moved the floor?'], hungover: ['Never. Drinking. Again.', 'Who\'s blinking so loud?', 'Oh God. Did I text someone?'],
  fire: ['FIRE! BLOODY FIRE!', 'It\'s MEANT to be flambéed!'], broke: ['Och, for f— ...fiddlesticks.', 'It was like that when I got here!'],
};
