// Dialogue for the three teaching neighbours (and later residents, workers, and Santa).
// Every spoken line is strictly <= 24 words, dry, warm, Australian spelling, zero tutorial jargon.

export const NEIGHBOUR_TALK_RADIUS = 5.0;

export const NEIGHBOURS = [
  {
    id: 'maren',
    name: 'Maren',
    place: 'tallyWoods',
    x: 324,
    z: 354,
    ry: 2.2,
    trade: 'timber',
    wants: { item: 'timber', count: 2 },
    gives: { item: 'rope', count: 2 },
    greet: 'Cold enough to crack an axe. Strike the stump when the grain stills, and keep half the pine.',
    tradeOffer: 'Trade two split pine for two coils of hemp rope from the northern depot?',
    thanks: 'Good clean split. Take this hemp rope. The northern depot sends far more than I can use.',
    after: 'The tall timber lies just off the path. Mind your runners on the stumps.',
    noticingLine: 'Ever notice every straight spar already has a little bell stamped into its butt?',
  },
  {
    id: 'olav',
    name: 'Olav',
    place: 'kettleLake',
    x: -392,
    z: 382,
    ry: -1.1,
    trade: 'fishing',
    wants: { item: 'broth', count: 1 },
    gives: { item: 'coal', count: 2 },
    greet: 'Black ice hums before it cracks. Pull the line on the second dip, and saw deep for clear ice.',
    tradeOffer: 'Swap a bowl of hot broth for two lumps of glossy black coal?',
    thanks: 'Still steaming. Take this coal for your fire. It came down from the high sheds last week.',
    after: 'The char bite best near the jetty. Clear ice lies a few paces further out.',
    noticingLine: 'Count the lines in the ice wall when the light drops. Someone keeps very tidy books.',
  },
  {
    id: 'bram',
    name: 'Bram',
    place: 'settlement',
    x: -168.5,
    z: 488.5,
    ry: -2.0,
    trade: 'cooking',
    wants: { item: 'carving', count: 1 },
    gives: { item: 'rope', count: 2 },
    greet: 'Kettle is already warm. Drop a lake char in and lift it off before it boils dry.',
    tradeOffer: 'Trade a carved wooden bird for two coils of good hemp rope?',
    thanks: 'A fine little bird. Take some rope in trade. A hearth soon wants walls around it.',
    after: 'Whittle a spare log by the fire when your fingers stiffen. Keeps the mind level.',
    noticingLine: 'Steam drifts south from the high flues even when the lake wind blows the other way.',
  },
];

// Gathering & crafting stations across the valley (no tutorial popups; contextual E prompt only).
export const STATIONS = [
  { id: 'chop1',  kind: 'timber',  label: 'Chop pine',    x: 339,  z: 356, r: 9.0 },
  { id: 'chop2',  kind: 'timber',  label: 'Chop pine',    x: 344,  z: 365, r: 9.0 },
  { id: 'fish1',  kind: 'fishing', label: 'Fish',         x: -408, z: 362, r: 10.0 },
  { id: 'ice1',   kind: 'ice',     label: 'Cut ice',      x: -424, z: 355, r: 11.0 },
  { id: 'cook1',  kind: 'cooking', label: 'Cook broth',   x: -160, z: 480, r: 6.5 },
  { id: 'carve1', kind: 'carving', label: 'Carve wood',   x: -151, z: 474, r: 6.0 },
];

// Camp workers up behind the ridge (Section 8.4): funny, tired, skilled, careful who listens.
// They only give their real names if you ask twice on different days.
export const CAMP_WORKERS = [
  {
    id: 'petra',
    realName: 'Petra',
    x: -222,
    z: 562,
    ry: 2.5,
    firstDay: 'Mind the tally slate by the bench. One extra toy duck does not clear the boot ledger.',
    secondDay: 'Petra, since you came back another day. Look at the hinges on this little wooden sleigh.',
    noticingLine: 'Every spare hinge gets counted twice before supper. Even the bent brass ones go back into the tin.',
  },
  {
    id: 'tomas',
    realName: 'Tomas',
    x: -206,
    z: 565,
    ry: 2.8,
    firstDay: 'Quiet when the shift bell swings. Shoes stay locked till the crate sleigh clears the ridge.',
    secondDay: 'Call me Tomas. I sand the rocking horses twice. Children notice splinters faster than clerks do.',
    noticingLine: 'Good ash runners on your sled. Somebody steamed the bends slow, not in a factory jig.',
  },
  {
    id: 'sora',
    realName: 'Sora',
    x: -214,
    z: 556,
    ry: 2.6,
    firstDay: 'Long shift, thin soup, bright paint. Nobody up on the terrace complains about the brushwork.',
    secondDay: 'Sora. Ask again tomorrow and I might lend you my good chisel for half a shift.',
    noticingLine: 'Everyone wears that bright wool scarf sooner or later. Warmest colour on the sheet.',
  },
];

// Quiet thank-you card left in your settlement mailbox (same ruled column cadence as the scrolled ledger in his hall).
export const MAILBOX_CARD = {
  sender: 'Thank-You Card',
  line: 'Warm thanks for steady timber and bright lamps. One scarf, six collars, one sled — carried forward neatly.',
};

// Hall walking paces & landmarks (Section 8.5 & Milestone 7).
// Nothing in Santa's hall moves faster than his normal walking pace (1.30 m/s).
export const HALL_SPEEDS = {
  santaNormal: 1.30,
  santaPastDoor: 1.45, // Slightly faster past the one closed side door — no dialogue change
  playerWalk: 1.18,
  workerMarch: 0.52,
  snowFall: 0.78,
  smokeRise: 0.72,
};

export const HALL_LANDMARKS = {
  windowX: 0.55,
  coatHookX: 5.8,
  sideDoorX: -7.6,
  sideDoorSpan: [ -9.3, -5.9 ],
  doorwayZ: 5.8,
};

// Pure helper: returns Santa's walking pace at hall x coordinate.
export function santaPaceAt(x) {
  const [lo, hi] = HALL_LANDMARKS.sideDoorSpan;
  return (x >= lo && x <= hi) ? HALL_SPEEDS.santaPastDoor : HALL_SPEEDS.santaNormal;
}

// Dynamic memory line: he remembers what you actually did, including quiet things nobody saw (<= 24 words).
export function santaMemoryLine(rules) {
  const bCount = rules?.settlement?.buildings?.length || 0;
  const finds = rules?.discoveredFinds?.size || 0;
  const errands = rules?.errands?.done?.length || 0;
  if (finds > 0) {
    return 'You slowed your team for a quiet thing off the track. Not many travellers stop when nobody is watching.';
  }
  if (bCount >= 4) {
    return `Your settlement has ${bCount} warm roofs around the fire now. Good timber holds the frost back cleanly.`;
  }
  if (errands >= 3) {
    return 'Our neighbours along the ridge spoke warmly of your errands. Polite company makes a long winter pass gently.';
  }
  return 'You came down the pass with a steady hand. Ledger kept his eyes off the eastern hill all afternoon.';
}

// Unhurried ~4-minute tour of his hall (8 beats across the gallery, ~30 s rhythm per beat, advanceable with E).
// Every line is gentle, unhurried, truthful in tone, Australian spelling, <= 24 words, and never confirms anything.
export const HALL_TOUR = [
  {
    id: 'welcome',
    targetX: 0.55,
    pauseSec: 28,
    line: 'Come in out of the weather. Warm your gloves by the candles; there is no hurry up here.',
  },
  {
    id: 'memory',
    targetX: 3.4,
    pauseSec: 28,
    dynamic: true, // replaced cleanly by santaMemoryLine(rules)
    line: 'You came down the pass with a steady hand. Even the quiet huskies seemed pleased with the snow.',
  },
  {
    id: 'east-gallery',
    targetX: 5.1,
    pauseSec: 28,
    line: 'Good winter light keeps a hall calm. The cedar floor still smells faintly of resin after all these years.',
  },
  {
    id: 'bell-window',
    targetX: 0.55,
    pauseSec: 32,
    ringBell: true,
    line: 'Listen — the city bell is ringing right on the hour. Everything above the clouds keeps tidy hours.',
  },
  {
    id: 'west-gifts',
    targetX: -4.2,
    pauseSec: 28,
    line: 'Every parcel down there goes to a proper name on the sheet. Nothing is forgotten once it is written.',
  },
  {
    id: 'past-door',
    targetX: -9.8, // Walks right past sideDoorX (-7.6) at 1.45 m/s with ZERO dialogue change!
    pauseSec: 26,
    line: 'We blend spruce needles into the tea this time of year. Keeps the throat clear through the dry cold.',
  },
  {
    id: 'west-return',
    targetX: -3.2,
    pauseSec: 26,
    line: 'The valley looks very small from the terrace, does it not? Every lantern finds its place before dark.',
  },
  {
    id: 'gift',
    targetX: 0.55,
    pauseSec: 30,
    givesGift: true,
    line: 'Before you take the sleigh back down, keep this small pin for your coat. Red wool wears the longest.',
  },
];

// Ask about the camp: always answers kindly, strictly in the past tense (Section 8.5).
export const SANTA_CAMP_REPLIES = [
  'They were very happy here. Good warm soup, steady timber, and honest work from dusk until morning.',
  'Every coat we issued was lined with wool, and every pair of boots was stoutly stitched for winter.',
];
