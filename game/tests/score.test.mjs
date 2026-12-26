import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync, readFileSync } from 'node:fs';

// just enough of a browser to run the music: one player, one settings list
const on = {}, listen = (t, f) => (on[t] ||= []).push(f), fire = (t, e = {}) => (on[t] || []).forEach(f => f({ key: '', preventDefault() {}, ...e }));
const players = [];
globalThis.Audio = class {
  constructor() { this.paused = true; this.ended = false; this.currentTime = 0; this.src = ''; this.h = {}; this.plays = []; players.push(this); }
  addEventListener(t, f) { this.h[t] = f; }
  play() { this.paused = false; this.ended = false; this.plays.push(this.src); return Promise.resolve(); }
  pause() { this.paused = true; }
  load() {} removeAttribute() { this.src = ''; }
  finish() { this.paused = true; this.ended = true; this.h.ended(); }
};
const gains = [];
const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
globalThis.window = { addEventListener: listen, AudioContext: class { constructor() { this.state = 'running'; this.currentTime = 0; } createGain() { const g = { gain: param(), connect() {} }; gains.push(g); return g; } createMediaElementSource() { return { connect: x => x }; } } };
const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
const node = () => ({ dataset: {}, classList: { contains: () => true }, h: {}, addEventListener(t, f) { this.h[t] = f; }, set innerHTML(v) { this.html = v; } });
const made = [], label = { textContent: '' }, box = { hidden: false };
let added = false;
globalThis.document = { hidden: false, addEventListener: listen, createElement: () => { const n = node(); made.push(n); return n; },
  querySelector: () => ({ after() { added = true; } }), getElementById: id => id === 'set-music' ? (added ? label : null) : id === 'strip-settings' ? box : null };

const { TUNES, momentOf, nextTune, updateScore, scoreState } = await import('../js/score.js');
const player = { mode: 'sleigh', x: 0, y: 10, z: 100, speed: 20 }, world = {}, rules = { soundOn: true, currentMood: 'day' }, home = { x: -160, z: 480 };
const base = { player, world, rules, home, cloudTop: 292, paused: false };
const run = (secs, over = {}) => { for (let t = 0; t < secs; t += 1 / 30) updateScore({ ...base, ...over, dt: 1 / 30 }); };

test('every tune has its file, small enough for a phone, and its credits', () => {
  for (const t of TUNES) {
    const f = new URL(`../../assets/audio/music/${t.id}.mp3`, import.meta.url);
    assert.ok(existsSync(f), t.id);
    assert.ok(statSync(f).size < 4e6, `${t.id} is ${(statSync(f).size / 1e6).toFixed(1)} MB`);
    assert.match(readFileSync(new URL('../../assets/audio/CREDITS.md', import.meta.url), 'utf8'), new RegExp(t.id));
  }
});

test('the moment follows what you are doing', () => {
  const m = (p, o = {}) => momentOf({ ...base, player: { ...player, ...p }, ...o }).when;
  assert.equal(m({}), 'run');
  assert.equal(m({ mode: 'foot', speed: 2 }), 'walk');
  assert.equal(m({ x: -160, z: 480, speed: 1 }), 'home');
  assert.equal(m({ mode: 'flying', y: 120 }), 'air');
  assert.equal(m({ mode: 'flying', y: 330 }), 'sky');
  assert.equal(m({ mode: 'terrace', y: 325 }), 'sky');
  assert.equal(m({}, { rules: { currentMood: 'storm' } }), 'storm');
  assert.equal(m({}, { launch: { phase: 'charging' } }), 'launch');
  assert.equal(m({}, { world: { inSantaHall: true } }), 'hall');
  assert.equal(m({}, { world: { activeBunker: { id: 'x' } } }), 'bunker');
});

test('the same tune never plays twice running when there is another for that place', () => {
  for (const roll of [0, 0.5, 0.99]) {
    assert.notEqual(nextTune({ place: 'valley', when: 'run' }, 'the-low-pass', roll).id, 'the-low-pass');
    assert.equal(nextTune({ place: 'valley', when: 'run' }, null, roll).place, 'valley');
  }
  assert.equal(nextTune({ place: 'air', when: 'air' }), null);
});

test('every place and light has a tune of its own', () => {
  const all = (m, last = null) => new Set([0, .2, .4, .6, .8, .99].map(r => nextTune(m, last, r)?.id));
  const at = (o, p = {}) => momentOf({ ...base, player: { ...player, ...p }, ...o });
  assert.deepEqual([...all(at({ rules: { currentMood: 'storm' } }))], ['eleven-below']);
  assert.deepEqual([...all(at({ world: { activeBunker: {} } }))], ['the-good-chairs']);
  assert.deepEqual([...all(at({ world: { inSantaHall: true } }))], ['tea-at-the-window']);
  const day = at({}), night = at({ rules: { currentMood: 'night', worldTime: 800 } }), dusk = at({ rules: { currentMood: 'day', worldTime: 960 + 560 } });
  assert.equal(day.mood, 'day'); assert.equal(night.mood, 'night'); assert.equal(dusk.mood, 'dusk');
  assert.ok(!all(day).has('slipstream') && all(night).has('slipstream') && all(dusk).has('last-of-the-light') && !all(night).has('last-of-the-light'));
  assert.ok(all(at({ rules: { currentMood: 'night' } }, { mode: 'foot', speed: 2 })).has('the-harp-under-the-ice'));
  assert.ok(all(at({}, { mode: 'skis' })).has('paper-snow'));
  for (const w of ['run', 'walk', 'home']) for (const mood of ['day', 'dusk', 'night']) assert.ok(all({ place: 'valley', when: w, mood }, 'kettle-lake').size >= 1);
  assert.notEqual(nextTune(at({ rules: { currentMood: 'storm' } }), 'eleven-below', 0).id, 'eleven-below');
  assert.equal(new Set(TUNES.map(t => t.id)).size, 12);
});

test('nothing sounds before the first tap, then a tune fades in, ends, rests and moves on', () => {
  run(5);
  assert.equal(players.length, 0);
  fire('pointerdown');
  assert.equal(players.length, 1);
  const el = players[0];
  assert.match(el.src, /^data:audio\/wav/);
  el.finish(); // the moment of silence must not count as a tune
  run(2); assert.equal(scoreState().tune, null);
  run(1); assert.equal(TUNES.find(t => t.id === scoreState().tune).when[0], 'run');
  run(3); assert.ok(gains[0].gain.value > 0.55);
  el.finish(); run(20); assert.equal(scoreState().tune, null);
  run(32); assert.notEqual(scoreState().tune, null);
});

test('flying up fades the valley out and the sky in; the launch cuts it short', () => {
  const sky = { player: { ...player, mode: 'flying', y: 330 } };
  const was = scoreState().tune;
  run(2, { player: { ...player, mode: 'flying', y: 120 } }); assert.equal(scoreState().tune, was);
  run(2, sky); assert.equal(scoreState().tune, was); assert.ok(gains[0].gain.value < 0.5);
  run(7, sky); assert.equal(TUNES.filter(t => t.id === scoreState().tune).some(t => t.place === 'sky'), true);
  run(8); assert.ok(TUNES.some(t => t.id === scoreState().tune && t.place === 'valley')); // back down
  run(1.2, { launch: { phase: 'charging' } }); assert.equal(scoreState().tune, null);
  run(6, { launch: { phase: 'charging' } }); assert.equal(scoreState().tune, null);
});

test('it can be switched off, by the Music line or with all sound, and comes back', () => {
  run(4); assert.notEqual(scoreState().tune, null);
  assert.equal(label.textContent, 'On');
  made[0].h.click(); assert.equal(label.textContent, 'Quiet'); run(3); assert.ok(gains[0].gain.value < 0.3);
  fire('keydown', { key: 'e' }); assert.equal(label.textContent, 'Off'); assert.equal(store.get('permafrost-music'), 'Off');
  run(2); assert.equal(scoreState().tune, null); assert.ok(players[0].paused);
  run(60); assert.equal(scoreState().tune, null);
  made[0].h.click(); assert.equal(label.textContent, 'On'); run(5); assert.notEqual(scoreState().tune, null);
  run(2, { rules: { ...rules, soundOn: false } }); assert.equal(scoreState().tune, null);
  run(5); assert.notEqual(scoreState().tune, null);
});

test('a hidden tab goes quiet, a missing file is skipped, and a broken frame never throws', () => {
  document.hidden = true; fire('visibilitychange'); assert.ok(players[0].paused);
  document.hidden = false; fire('visibilitychange'); assert.ok(!players[0].paused);
  players[0].h.error(); assert.equal(scoreState().tune, null); run(50); assert.notEqual(scoreState().tune, null);
  assert.doesNotThrow(() => updateScore({}));
  assert.equal(scoreState().failed, true);
  assert.doesNotThrow(() => run(1));
});
