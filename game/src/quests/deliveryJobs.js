// The mail: who lives where, and the fourteen parcels they need carried.
export const ISLANDERS = {
  town: { name: 'Wenna Tull', role: 'Postmaster', look: { skin: '#a86f4a', legs: '#2c3a52', boots: '#4a2f22', hair: '#d8d2c8', style: 'bun', outfit: 'vest', trim: '#23446b', coat: '#f3ead6', glasses: true, hat: 'none', tool: 'book' }, idle: 'The bag never empties, courier. It only changes weight.', after: 'Seven lamps, and the bag is still full. Some things even you cannot fix.' },
  terraces: { name: 'Bramble Sook', role: 'Rice farmer', look: { skin: '#8d5a3a', coat: '#7fae4a', legs: '#6b5a3e', boots: '#3d3226', hair: '#1f1a18', hat: 'straw', hatColor: '#e8cf8a', sleeves: 'short', belt: '#6d3d22', tool: 'rake' }, idle: 'Every step up here was somebody\'s whole winter.', after: 'It rained all night on dry seed and sound roofs. I slept through it. Me!' },
  jungle: { name: 'Dr. Ilse Moth', role: 'Botanist', look: { skin: '#e0ac84', coat: '#e9e2d0', legs: '#4c6b4a', boots: '#5a3b28', hair: '#a8482c', style: 'tail', outfit: 'vest', trim: '#7d9a50', glasses: true, hat: 'sun', hatColor: '#d9c9a0', tool: 'book' }, idle: 'Hush. The banyan is counting the rain.', after: 'The banyan stopped counting. It says you may keep the change.' },
  pass: { name: 'Tavi Highwater', role: 'Kite maker', look: { skin: '#b97a50', coat: '#8a72cf', legs: '#39324f', boots: '#5a3b28', hair: '#231a2a', style: 'long', outfit: 'jacket', trim: '#ffd45e', hat: 'band', hatColor: '#ff6b4a', scarf: '#ffd45e' }, idle: 'Wind\'s in a mood. Good. So am I.', after: 'I flew a kite with your face on it. The gulls saluted. Mostly.' },
  mangroves: { name: 'Grandpa Nettle', role: 'Crab fisher', look: { skin: '#7a4a30', coat: '#d98a5a', legs: '#4a6a70', boots: '#33403f', hair: '#eeeae2', beard: true, sleeves: 'short', shorts: true, hat: 'sun', hatColor: '#cdb06a', tool: 'rod' }, idle: 'Tide out: walk. Tide in: row. Simple life.', after: 'You again. Good. Sit. No, really: sit.' },
  beach: { name: 'Captain Perrin Loe', role: 'Retired sailor', look: { skin: '#c68860', coat: '#f4f0e4', legs: '#27405e', boots: '#2b2b30', hair: '#8f8f94', beard: true, outfit: 'jacket', trim: '#27405e', hat: 'courier', hatColor: '#f4f0e4' }, idle: 'She\'s not wrecked. She\'s standing up to stretch.', after: 'Every night I count seven lights. Then I count them again, for pleasure.' },
  harbour: { name: 'Big Oda', role: 'Crane driver', look: { skin: '#6d412b', coat: '#f0722e', legs: '#34404c', boots: '#26262b', hair: '#17120f', style: 'curly', outfit: 'vest', trim: '#34404c', hat: 'hard', hatColor: '#ffd45e', size: 1.13, tool: 'hammer' }, idle: 'Mantis lifts forty tonnes. I lift the mood.', after: 'They want to name the breakwater after you. I said: name the crane.' },
};

/** trait: fragile loses worth when shaken, fresh loses worth with time, heavy slows the van. */
export const JOBS = [
  { id: 'matches', from: 'town', to: 'terraces', item: 'Crate of dry matches', trait: null, pay: 25, ask: 'Bramble\'s lamps are out and the matches are soaked. Up the Rice Road, first shop you smell.', thanks: 'Dry! Actually dry! Take this oil. A lighthouse wants it more than my kitchen does.', later: 'Dry! Actually dry! The whole valley cooks tonight, and there is a bowl with your name on.' },
  { id: 'trumpet', from: 'town', to: 'beach', item: 'A mended trumpet', trait: 'fragile', pay: 35, ask: 'Captain Loe\'s trumpet, soldered twice. Easy on the corners or it will play flat forever.', thanks: 'Listen to that! They\'ll hear me in the harbour. And that is a threat.' },
  { id: 'ricecakes', from: 'terraces', to: 'jungle', item: 'Warm rice cakes', trait: 'fresh', limit: 170, pay: 35, ask: 'The doctor forgets to eat. These are good while they steam, so drive like it.', thanks: 'Still warm. You have saved the study of botany.' },
  { id: 'seedrice', from: 'terraces', to: 'harbour', item: 'Twelve sacks of seed rice', trait: 'heavy', pay: 45, ask: 'If the monsoon takes these fields, this seed starts the next ones. Get it to the docks.', thanks: 'Next year\'s dinner, safe and stacked. Good hauling.' },
  { id: 'glowmoss', from: 'jungle', to: 'pass', item: 'Jar of glow-moss', trait: 'fragile', pay: 35, gift: 'kite', ask: 'Tavi sews it into kites so they can be found at night. The jar is older than both of us.', thanks: 'It hums! Here, a mail kite of my own. Jump from somewhere high and hold the jump key.' },
  { id: 'medicine', from: 'jungle', to: 'town', item: 'Banyan sap medicine', trait: 'fresh', limit: 200, pay: 40, ask: 'For the Semaya clinic. It forgets what it is for after a few minutes in the sun.', thanks: 'The clinic will sleep tonight, thanks to you.' },
  { id: 'nephewkite', from: 'pass', to: 'mangroves', item: 'A very small kite', trait: 'fragile', pay: 35, ask: 'For Nettle\'s grandchild. Paper and spit, this one. No heroics.', thanks: 'There it is at last. You\'ll hear the shrieking from here.' },
  { id: 'fanblade', from: 'pass', to: 'harbour', item: 'Spare fan blade', trait: 'heavy', pay: 45, ask: 'Oda is melting it into a hinge for the breakwater. Watch it on the descent, it steers for you.', thanks: 'Ha! Weighs more than my cousin. Perfect.' },
  { id: 'crabs', from: 'mangroves', to: 'town', item: 'Live mud crabs', trait: 'fresh', limit: 230, pay: 40, ask: 'They are angry now. Later they will be angrier, and loose.', thanks: 'All eleven! It said twelve? ...Check your van tonight.' },
  { id: 'bottle', from: 'mangroves', to: 'beach', item: 'A letter in a bottle', trait: null, pay: 30, ask: 'Floated past my door with the Captain\'s name on it. Forty years late, by the stamp.', thanks: 'She wrote back. All that time, she wrote back.' },
  { id: 'seaflowers', from: 'beach', to: 'jungle', item: 'Pressed sea flowers', trait: 'fragile', pay: 35, ask: 'The doctor collects things that should not grow. These bloomed on my hull.', thanks: 'Salt petals, on iron! Nobody will believe me. Wonderful.' },
  { id: 'seasalt', from: 'beach', to: 'terraces', item: 'Barrel of sea salt', trait: 'heavy', pay: 40, ask: 'For the pickling. The valley trail is shorter, if your axles have courage.', thanks: 'That is a year of pickles you just carried up a hill.' },
  { id: 'propeller', from: 'harbour', to: 'mangroves', item: 'An outboard propeller', trait: 'heavy', pay: 40, ask: 'Nettle has been rowing since spring out of pure stubbornness. End it.', thanks: 'Hm. Suppose I could go faster. Suppose I might.' },
  { id: 'stormglass', from: 'harbour', to: 'pass', item: 'Storm glass', trait: 'fragile', pay: 45, ask: 'It tells you when the sky turns. Tavi wants to argue with it. Both bridges, no bumps.', thanks: 'It says we have days, not weeks. Then light the lamps, courier.', later: 'It says: clear skies, and mind the courier. Ha! It has learned some manners.' },
];

export const TRAITS = {
  fragile: { label: 'Fragile', color: '#ff8fa0', hint: 'hard knocks cost you' },
  fresh: { label: 'Fresh', color: '#8fe08a', hint: 'quicker is better' },
  heavy: { label: 'Heavy', color: '#ffc46b', hint: 'the van feels it' },
};

export const jobById = (id) => JOBS.find((j) => j.id === id);
