// Items, pack rules, eight trades with visible unlocks, recipes, and settlement building costs.
// Pure data — Australian spelling, no browser dependencies.

export const ITEMS = {
  timber: { id: 'timber', name: 'Split Timber',  weight: 1, edible: false, note: 'Straight valley pine.' },
  ice:    { id: 'ice',    name: 'Clear Ice',     weight: 1, edible: false, note: 'Cut deep from Kettle Lake.' },
  char:   { id: 'char',   name: 'Arctic Char',   weight: 1, edible: false, note: 'Cold-water silver fish.' },
  broth:  { id: 'broth',  name: 'Hot Broth',     weight: 1, edible: true,  note: 'Warms hands and dogs alike.' },
  carving:{ id: 'carving',name: 'Carved Bird',   weight: 1, edible: false, note: 'A little snow petrel in pine.' },
  rope:   { id: 'rope',   name: 'Hemp Rope',     weight: 1, edible: false, note: 'Stamped at the northern depot.' },
  coal:   { id: 'coal',   name: 'Black Coal',    weight: 1, edible: false, note: 'Heavy, glossy, and burns red.' },
  redPin: { id: 'redPin', name: 'Red Coat Pin',  weight: 0, edible: false, note: 'Warm wool and red lacquer, pressed with a little bell.' },
};

export const BASE_PACK_LIMIT = 24;

export const TRADES = [
  {
    id: 'mushing', name: 'Mushing',
    unlocks: {
      3: 'Lead dogs turn sharper',
      6: 'Longer burst charge',
      10: 'Pack holds six more',
      15: 'Cleaner corner drift',
      20: 'Dogs climb steeper snow',
      30: 'Faster burst recovery',
      40: 'Pack holds twelve more',
    },
  },
  {
    id: 'skiing', name: 'Skiing',
    unlocks: {
      3: 'Higher ski jump',
      6: 'Faster downhill tuck',
      10: 'Tighter tree carve',
      15: 'Quicker herringbone climb',
      20: 'Soft landing glide',
      30: 'Faster flat pole glide',
      40: 'Effortless powder turn',
    },
  },
  {
    id: 'timber', name: 'Timber',
    unlocks: {
      3: 'Two logs on a clean split',
      6: 'Broader grain mark',
      10: 'Three logs on a clean split',
      15: 'Faster split rhythm',
      20: 'Four logs on a clean split',
      30: 'Even a slip yields two logs',
      40: 'Five logs on a clean split',
    },
  },
  {
    id: 'ice', name: 'Ice',
    unlocks: {
      3: 'Two blocks on a clean cut',
      6: 'Wider clear vein',
      10: 'Three blocks on a clean cut',
      15: 'Faster ice saw cut',
      20: 'Four blocks on a clean cut',
      30: 'Even a rough cut yields two',
      40: 'Five blocks on a clean cut',
    },
  },
  {
    id: 'fishing', name: 'Fishing',
    unlocks: {
      3: 'Double catch on deep bites',
      6: 'Wider bite mark',
      10: 'Heavier silver lake char',
      15: 'Faster nibble to bite',
      20: 'Three fish on a clean pull',
      30: 'Trophy kettle char weight',
      40: 'Four fish on a clean pull',
    },
  },
  {
    id: 'building', name: 'Building',
    unlocks: {
      2: 'Pack holds four more',
      3: 'Faster plan placement',
      4: 'Pack holds four more',
      5: 'Faster winter raise',
      6: 'Pack holds six more',
    },
  },
  {
    id: 'cooking', name: 'Cooking',
    unlocks: {
      3: 'Richer broth warmth',
      6: 'Two bowls per pot',
      10: 'Wider kettle mark',
      15: 'Faster kettle simmer',
      20: 'Three bowls per pot',
      30: 'Stronger broth burst',
      40: 'Four bowls per pot',
    },
  },
  {
    id: 'carving', name: 'Carving',
    unlocks: {
      3: 'Wider carving notch',
      6: 'Faster knife stroke',
      10: 'Two carvings per spar',
      15: 'Every second clean carve saves pine',
      20: 'Three carvings per spar',
      30: 'Even a slip yields two',
      40: 'Four carvings per spar',
    },
  },
];

export const TRADE_IDS = TRADES.map(t => t.id);

export const RECIPES = {
  broth:   { id: 'broth',   trade: 'cooking', input: { char: 1 },   output: { broth: 1 },   xp: 26 },
  carving: { id: 'carving', trade: 'carving', input: { timber: 1 }, output: { carving: 1 }, xp: 25 },
};

// Nine settlement build steps (order matches BUILDS in art-direction/js/scenes.js).
// Timber & ice come from gathering; rope & coal come from people who get them from him.
// Each step adds `lamps` lit windows/lanterns in town (summing to 14 + 1 starting fire = 15 = total camp sheds).
export const BUILD_COSTS = [
  { id: 'cabin1',     name: 'A fire and one cabin',    model: 'cabin',      lamps: 1, cost: { timber: 4, ice: 2 } },
  { id: 'kennel',     name: 'A kennel for the huskies',model: 'kennel',     lamps: 1, cost: { timber: 4, rope: 1 } },
  { id: 'workshop',   name: 'A workshop',              model: 'workshop',   lamps: 2, cost: { timber: 6, ice: 2, rope: 1 } },
  { id: 'glasshouse', name: 'A glasshouse',            model: 'glasshouse', lamps: 1, cost: { timber: 4, ice: 6, coal: 1 } },
  { id: 'cabin2',     name: 'A second cabin',          model: 'cabin',      lamps: 1, cost: { timber: 6, ice: 3, rope: 1 } },
  { id: 'hall',       name: 'The great hall',          model: 'hall',       lamps: 2, cost: { timber: 10, ice: 6, rope: 2, coal: 2 } },
  { id: 'belfry',     name: 'A bell tower',            model: 'belfry',     lamps: 1, cost: { timber: 8, ice: 8, rope: 2, coal: 2 } },
  { id: 'tree',       name: 'The tree',                model: 'tree',       lamps: 2, cost: { timber: 4, rope: 2, coal: 2 } },
  { id: 'lamps',      name: 'Lamps down every path',   model: 'lampPost',   lamps: 3, cost: { timber: 4, ice: 4, coal: 3 } },
];
