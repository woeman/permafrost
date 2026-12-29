// Five residents on Bunker Row. Rich, charming, polite about terrible things.
// Every spoken line is strictly <= 24 words, Australian spelling, zero preachy words.

import { BUNKERS } from '../js/land.js';

export const RESIDENTS = [
  {
    id: 'corwin',
    name: 'Corwin Ashby-Thrale',
    bunker: BUNKERS[0],
    prop: 'wineRack',
    proudOf: 'Forty cases of claret and not a single corkscrew in the hill.',
    notTold: 'Who stayed behind on the tarmac.',
    greet: 'I came here to be nobody. Do you know who I am? Mind the velvet step.',
    idle: 'Splendid silence down here. One almost forgets what all those tickets were for.',
    noticingLine: 'The north gate is pure courtesy, naturally. Keeps the cold from getting familiar.',
  },
  {
    id: 'philippa',
    name: 'Philippa Voss',
    bunker: BUNKERS[1],
    prop: 'portraits',
    proudOf: 'Her entire former board, framed in gilt along the curved wall.',
    notTold: 'What happens after six o’clock.',
    greet: 'Do come in. We do not have staff here. We have a family that leaves at six.',
    idle: 'Every portrait is hung level, even on a round wall. Kindness takes discipline.',
    noticingLine: 'How thoughtful of the valley folk to keep the firewood stacked so neatly by the gate.',
  },
  {
    id: 'dunstan',
    name: 'Dunstan Oake',
    bunker: BUNKERS[2],
    prop: 'chair',
    proudOf: 'The curved lounge chair that made him rich and kept him awake.',
    notTold: 'How many chairs sit stacked by the frozen lake.',
    greet: 'Personally I think the wall keeps people in. Care for a dry biscuit?',
    idle: 'Sit anywhere except the prototype. It corrects your posture whether you ask or not.',
    noticingLine: 'Notice which way the wall lamps point at dusk. Cheerful engineering, really.',
  },
  {
    id: 'harriet',
    name: 'Harriet Penn',
    bunker: BUNKERS[3],
    prop: 'vane',
    proudOf: 'A brass weathervane bolted indoors that always points to calm.',
    notTold: 'Where the straight panelling came from.',
    greet: 'Mind the draught. I paid a small fortune to have the wind routed round the valley.',
    idle: 'Empty hulls always insured better than full ones. Less rattling in rough weather.',
    noticingLine: 'The hills stay remarkably clean when somebody sweeps behind the ridge.',
  },
  {
    id: 'alastair',
    name: 'Alastair Gorse',
    bunker: BUNKERS[4],
    prop: 'clocks',
    proudOf: 'Six antique clocks all tuned four minutes ahead of the valley.',
    notTold: 'What the hill bell actually rings for.',
    greet: 'Splendid view, is it not? I had the ridge trimmed so the smoke clears by breakfast.',
    idle: 'Being four minutes early is the whole secret of a quiet life.',
    noticingLine: 'Your name is nearly ready for the brass list. Very polite people up at the gate.',
  },
];
