// The owner's open questions (Section 10) and Claude's proposals (Section 11).
// None of the open questions are settled here; change any proposal to false to turn it off.

export const OPEN = {
  flyingCost: null,      // Flying is free, and nobody says why.
  hands: 'offered',      // Noticeboard makes the offer; player may take it or walk away.
  wallCanFall: false,    // Nothing in the game says the wall can or cannot come down.
  chair: null,           // The coat hangs on its hook; E does nothing.
  skiSecret: null,       // Skis can reach the camp quietly; nothing requires it.
};

export const PROPOSALS = {
  redFire: true,         // [P] Fire prints red, because the coal is his.
  rollerWipe: true,      // [P] Ink roller wipes across the sheet on day/night/storm changes.
  valleyScale: 1,        // [P] Valley size multiplier (1 = 2.4 km by 1.6 km).
  twelveFinds: true,     // [P] Twelve small finds off the paths.
  dogNames: true,        // [P] Named huskies with individual habits.
  eightTrades: true,     // [P] Eight trades (levels 1-40) with visible unlocks.
  noticing: true,        // [P] Unmentioned ninth trade: Noticing.
  campLampsDrain: true,  // [P] Each lit lamp in the settlement dims one in the camp on the hill.
  bunkerTrio: true,      // [P] Corwin Ashby-Thrale, Philippa Voss, and Dunstan Oake.
};

export const DOG_ROSTER = [
  { name: 'Biscuit',        role: 'lead',   side:  1, row: 2, habit: 'eager' },
  { name: 'Admiral',        role: 'lead',   side: -1, row: 2, habit: 'stares' },
  { name: 'Mum',            role: 'swing',  side:  1, row: 1, habit: 'steady' },
  { name: 'Second Biscuit', role: 'swing',  side: -1, row: 1, habit: 'bouncy' },
  { name: 'Ledger',         role: 'wheel',  side:  1, row: 0, habit: 'avoidsCamp' },
  { name: 'Gav',            role: 'wheel',  side: -1, row: 0, habit: 'barker' },
];
