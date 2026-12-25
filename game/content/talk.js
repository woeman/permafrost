// Dialogue for the three teaching neighbours (and later residents, workers, and Santa).
// Every spoken line is strictly <= 24 words, dry, warm, Australian spelling, zero tutorial jargon.

export const NEIGHBOURS = [
  {
    id: 'maren',
    name: 'Maren',
    place: 'tallyWoods',
    x: 334,
    z: 358,
    ry: 2.2,
    trade: 'timber',
    wants: { item: 'timber', count: 2 },
    gives: { item: 'rope', count: 2 },
    greet: 'Cold enough to crack an axe. Strike the stump when the grain stills, and keep half the pine.',
    thanks: 'Good clean split. Take this hemp rope. The northern depot sends far more than I can use.',
    after: 'The tall timber lies just off the path. Mind your runners on the stumps.',
    noticingLine: 'Ever notice every straight spar already has a little bell stamped into its butt?',
  },
  {
    id: 'olav',
    name: 'Olav',
    place: 'kettleLake',
    x: -404,
    z: 378,
    ry: -1.1,
    trade: 'fishing',
    wants: { item: 'broth', count: 1 },
    gives: { item: 'coal', count: 2 },
    greet: 'Black ice hums before it cracks. Pull the line on the second dip, and saw deep for clear ice.',
    thanks: 'Still steaming. Take this coal for your fire. It came down from the high sheds last week.',
    after: 'The char bite best near the jetty. Clear ice lies a few paces further out.',
    noticingLine: 'Count the lines in the ice wall when the light drops. Someone keeps very tidy books.',
  },
  {
    id: 'bram',
    name: 'Bram',
    place: 'settlement',
    x: -156.5,
    z: 482.5,
    ry: -2.0,
    trade: 'cooking',
    wants: { item: 'carving', count: 1 },
    gives: { item: 'rope', count: 2 },
    greet: 'Kettle is already warm. Drop a lake char in and lift it off before it boils dry.',
    thanks: 'A fine little bird. Take some rope in trade. A hearth soon wants walls around it.',
    after: 'Whittle a spare log by the fire when your fingers stiffen. Keeps the mind level.',
    noticingLine: 'Funny how the ridge stays bright all night until someone lights another lantern down here.',
  },
];

// Gathering & crafting stations across the valley (no tutorial popups; contextual E prompt only).
export const STATIONS = [
  { id: 'chop1',  kind: 'timber',  label: 'Chop pine',    x: 339,  z: 356, r: 9.0 },
  { id: 'chop2',  kind: 'timber',  label: 'Chop pine',    x: 344,  z: 365, r: 9.0 },
  { id: 'fish1',  kind: 'fishing', label: 'Fish',         x: -408, z: 362, r: 10.0 },
  { id: 'ice1',   kind: 'ice',     label: 'Cut ice',      x: -424, z: 355, r: 11.0 },
  { id: 'cook1',  kind: 'cooking', label: 'Cook broth',   x: -160, z: 480, r: 7.5 },
  { id: 'carve1', kind: 'carving', label: 'Carve wood',   x: -156, z: 477, r: 7.5 },
];
