import test from 'node:test';
import assert from 'node:assert/strict';
import { NEIGHBOURS, CAMP_WORKERS } from '../content/talk.js';
import { RESIDENTS } from '../content/residents.js';
import { ERRANDS } from '../content/errands.js';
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

function wordsOf(str) {
  return String(str || '').trim().split(/\s+/).filter(Boolean);
}

function tokensOf(str) {
  return String(str || '').toLowerCase().match(/[a-z]+/g) || [];
}

function collectAllSpeech() {
  const lines = [];
  for (const n of NEIGHBOURS) {
    for (const k of ['greet', 'thanks', 'after', 'noticingLine']) {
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
    for (const k of ['offer', 'progress', 'complete', 'decline']) {
      if (e[k]) lines.push({ src: `errand:${e.id}.${k}`, text: e[k] });
    }
  }
  for (const f of SMALL_FINDS) {
    if (f.line) lines.push({ src: `find:${f.id}`, text: f.line });
  }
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
