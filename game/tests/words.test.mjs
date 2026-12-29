import test from 'node:test';
import assert from 'node:assert/strict';
import { NEIGHBOURS, CAMP_WORKERS, HALL_TOUR, SANTA_CAMP_REPLIES, MAILBOX_CARD, santaMemoryLine } from '../content/talk.js';
import { RESIDENTS } from '../content/residents.js';
import { ERRANDS } from '../content/errands.js';
import { ITEMS } from '../content/things.js';
import { SMALL_FINDS } from '../js/land.js';

// American spellings disallowed across all player-facing prose (Australian spelling required).
const AMERICAN = [
  'color', 'colors', 'colored', 'coloring',
  'center', 'centers', 'centered',
  'gray', 'grays',
  'neighbor', 'neighbors', 'neighborhood',
  'harbor', 'favor', 'favors', 'honor', 'honors',
  'meter', 'meters', 'traveling', 'traveled', 'marvelous',
  'realize', 'apologize', 'organize', 'catalog', 'defense',
];

// Preachy words disallowed in spoken dialogue (the player works it out from what they see).
const FORBIDDEN_SPEECH = [
  'exploit', 'exploited', 'exploitation',
  'slave', 'slaves', 'slavery',
  'capitalism', 'capitalist',
  'system', 'systems', 'systemic',
  'oppress', 'oppressed', 'oppression',
  'complicit',
];

// Milestone 7 check: NO player-facing text may mention or confirm any of the Santa signs.
const FORBIDDEN_SIGN_MENTIONS = [
  'reflection',
  'eyes open',
  'eyes shut',
  'awake',
  'naughty list',
  'debt',
  'debts',
  'handwriting',
  'keys behind',
  'behind his back',
  'shift change',
  'walks faster',
  'past tense',
  'he knows',
  'in on it',
  'refuses to look',
  'pretends not to look',
];

function wordsOf(str) {
  return String(str || '').trim().split(/\s+/).filter(Boolean);
}

function tokensOf(str) {
  return String(str || '').toLowerCase().match(/[a-z]+/g) || [];
}

function collectAllSpeech() {
  const lines = [];
  for (const n of NEIGHBOURS) {
    for (const k of ['greet', 'tradeOffer', 'thanks', 'after', 'noticingLine']) {
      if (n[k]) lines.push({ src: `neighbour:${n.id}.${k}`, text: n[k] });
    }
  }
  for (const w of CAMP_WORKERS) {
    for (const k of ['firstDay', 'secondDay', 'noticingLine']) {
      if (w[k]) lines.push({ src: `worker:${w.id}.${k}`, text: w[k] });
    }
  }
  for (const r of RESIDENTS) {
    for (const k of ['greet', 'idle', 'noticingLine']) {
      if (r[k]) lines.push({ src: `resident:${r.id}.${k}`, text: r[k] });
    }
  }
  for (const e of ERRANDS) {
    for (const k of ['offer', 'progress', 'failed', 'complete', 'decline']) {
      if (e[k]) lines.push({ src: `errand:${e.id}.${k}`, text: e[k] });
    }
  }
  for (const f of SMALL_FINDS) {
    if (f.line) lines.push({ src: `find:${f.id}`, text: f.line });
  }
  for (const b of HALL_TOUR) {
    if (b.line) lines.push({ src: `hallTour:${b.id}`, text: b.line });
  }
  for (let i = 0; i < SANTA_CAMP_REPLIES.length; i++) {
    lines.push({ src: `santaCamp:${i}`, text: SANTA_CAMP_REPLIES[i] });
  }
  lines.push({ src: 'mailboxCard', text: MAILBOX_CARD.line });
  lines.push({ src: 'santaMemory:finds', text: santaMemoryLine({ discoveredFinds: new Set(['a']), settlement: { buildings: [] }, errands: { done: [] } }) });
  lines.push({ src: 'santaMemory:town', text: santaMemoryLine({ discoveredFinds: new Set(), settlement: { buildings: [1, 2, 3, 4] }, errands: { done: [] } }) });
  lines.push({ src: 'santaMemory:errands', text: santaMemoryLine({ discoveredFinds: new Set(), settlement: { buildings: [] }, errands: { done: [1, 2, 3] } }) });
  lines.push({ src: 'santaMemory:default', text: santaMemoryLine({ discoveredFinds: new Set(), settlement: { buildings: [] }, errands: { done: [] } }) });
  return lines;
}

test('no spoken line exceeds 24 words', () => {
  for (const { src, text } of collectAllSpeech()) {
    const count = wordsOf(text).length;
    assert.ok(count <= 24, `${src} has ${count} words (max 24): "${text}"`);
  }
});

test('no errand title exceeds 6 words and all 15 errands exist across 5 residents', () => {
  assert.equal(RESIDENTS.length, 5);
  assert.equal(ERRANDS.length, 15);
  for (const e of ERRANDS) {
    const count = wordsOf(e.title).length;
    assert.ok(count <= 6, `errand ${e.id} title has ${count} words (max 6): "${e.title}"`);
  }
});

test('no American spelling appears in any spoken line or errand title', () => {
  const amerSet = new Set(AMERICAN);
  const items = [
    ...collectAllSpeech(),
    ...ERRANDS.map(e => ({ src: `errandTitle:${e.id}`, text: e.title })),
  ];
  for (const { src, text } of items) {
    for (const tok of tokensOf(text)) {
      assert.ok(!amerSet.has(tok), `American spelling "${tok}" in ${src}: "${text}"`);
    }
  }
});

test('no preachy or theme-explaining words appear in speech', () => {
  const badSet = new Set(FORBIDDEN_SPEECH);
  for (const { src, text } of collectAllSpeech()) {
    for (const tok of tokensOf(text)) {
      assert.ok(!badSet.has(tok), `Forbidden word "${tok}" in ${src}: "${text}"`);
    }
  }
});

test('no player-facing text or item note mentions any of the Santa signs', () => {
  const allTexts = [
    ...collectAllSpeech(),
    ...Object.values(ITEMS).map(it => ({ src: `item:${it.id}`, text: `${it.name} ${it.note}` })),
    ...ERRANDS.map(e => ({ src: `errandTitle:${e.id}`, text: e.title })),
  ];
  for (const { src, text } of allTexts) {
    const lower = String(text).toLowerCase();
    for (const phrase of FORBIDDEN_SIGN_MENTIONS) {
      assert.ok(!lower.includes(phrase), `Santa sign leaked ("${phrase}") in ${src}: "${text}"`);
    }
  }
});

test('Part 13: banned lines, open-question answers, lamp reveals, Santa untruths, and compass errors cannot return', () => {
  const all = collectAllSpeech();

  // 1) Tomas & Dunstan must not answer OPEN.skiSecret (skis/lanterns/watchtowers)
  for (const { src, text } of all) {
    const lower = text.toLowerCase();
    assert.ok(!lower.includes('watchtower'), `watchtower/ski-secret leaked in ${src}: "${text}"`);
    assert.ok(!lower.includes('give you away'), `ski-secret lantern hint leaked in ${src}: "${text}"`);
    assert.ok(!lower.includes('no lantern to tell'), `Tomas ski-secret line returned in ${src}: "${text}"`);
  }

  // 2) Nobody ever mentions the camp/town lamp link (Bram, Petra, or anyone else)
  for (const { src, text } of all) {
    const lower = text.toLowerCase();
    assert.ok(!lower.includes('town lights'), `Petra town-lights reveal returned in ${src}: "${text}"`);
    assert.ok(!lower.includes('sheds nice and sleepy'), `Petra shed-lamp reveal returned in ${src}: "${text}"`);
    assert.ok(!lower.includes('ridge stays bright'), `Bram ridge-lamp reveal returned in ${src}: "${text}"`);
    assert.ok(!lower.includes('lights another lantern'), `Bram lamp-drain reveal returned in ${src}: "${text}"`);
  }

  // 3) Santa never says anything untrue
  const santaLines = [
    ...HALL_TOUR.map(b => b.line),
    ...SANTA_CAMP_REPLIES,
  ].join(' ').toLowerCase();
  assert.ok(!santaLines.includes('evening prayers'), 'Santa untruth "evening prayers" returned');
  assert.ok(!santaLines.includes('everyone who stayed left'), 'Santa untruth "everyone who stayed left" returned');

  // 4) Philippa never explains the joke with "supply chains"
  for (const { src, text } of all) {
    assert.ok(!text.toLowerCase().includes('supply chain'), `Philippa "supply chains" line returned in ${src}: "${text}"`);
  }

  // 5) Tally Woods is WEST, never east!
  for (const { src, text } of all) {
    if (/tally woods/i.test(text)) {
      assert.ok(!/\beast\b/i.test(text), `Tally Woods mistakenly placed east in ${src}: "${text}"`);
    }
  }
});
