import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { loopMix, shotsFor, LOOPS } from '../js/sfx.js';

const P = o => ({ mode: 'sleigh', speed: 0, y: 20, grounded: true, ...o });
const S = (p, o = {}) => ({ player: P(p), world: {}, rules: { soundOn: true, currentMood: 'day' }, ...o });
const N = o => ({ flying: false, terrace: false, foot: false, grounded: true, above: false, lifting: false, finds: 0, burst: 0, side: 0, moving: false, stride: 0, ...o });
const names = l => l.map(x => x[0]);

test('huskies and runners are heard on a moving sleigh and get stronger with speed', () => {
  const slow = loopMix(S({ speed: 4 })), fast = loopMix(S({ speed: 26 }));
  assert.ok(slow['huskies-run'][0] > 0 && fast['huskies-run'][0] > slow['huskies-run'][0]);
  assert.ok(fast.runners[0] > slow.runners[0] && fast['huskies-run'][1] > slow['huskies-run'][1]);
  assert.equal(fast['fly-wind'][0], 0);
});
test('no paws or runners when stopped, in the air, on foot; no dogs on skis', () => {
  for (const p of [{ speed: 0 }, { speed: 20, grounded: false }, { speed: 3, mode: 'foot' }]) { const m = loopMix(S(p)); assert.equal(m['huskies-run'][0], 0); assert.equal(m.runners[0], 0); }
  const skis = loopMix(S({ speed: 15, mode: 'skis' })); assert.equal(skis['huskies-run'][0], 0); assert.ok(skis.runners[0] > 0);
});
test('wind rises with speed while flying', () => {
  assert.ok(loopMix(S({ mode: 'flying', speed: 70, y: 200 }))['fly-wind'][0] > loopMix(S({ mode: 'flying', speed: 20, y: 200 }))['fly-wind'][0]);
});
test('every loop is silent when sound is off, paused, indoors or during the launch', () => {
  const p = { speed: 20 };
  for (const s of [S(p, { rules: { soundOn: false } }), S(p, { paused: true }), S(p, { world: { inSantaHall: true, inside: true } }), S(p, { world: { activeBunker: {} } }), S(p, { launch: { phase: 'charging' } }), S(p, { launch: { phase: 'committed' } })])
    for (const [v] of Object.values(loopMix(s))) assert.equal(v, 0);
});
test('single sounds start once, on the change', () => {
  assert.deepEqual(names(shotsFor(N({ lifting: true }), N())), ['magic-lift']);
  assert.deepEqual(names(shotsFor(N({ lifting: true }), N({ lifting: true }))), []);
  assert.deepEqual(names(shotsFor(N({ flying: true, grounded: false }), N({ lifting: true }))), []);
  assert.deepEqual(names(shotsFor(N({ flying: true, grounded: false }), N())), ['magic-lift']);
  assert.deepEqual(names(shotsFor(N({ flying: true, above: true }), N({ flying: true }))), ['magic-clouds']);
  assert.deepEqual(names(shotsFor(N(), N({ flying: true }))), ['magic-land']);
  assert.deepEqual(names(shotsFor(N({ flying: true, above: true }), N({ terrace: true, foot: true, above: true }))), []);
  assert.deepEqual(names(shotsFor(N({ finds: 3 }), N({ finds: 2 }))), ['magic-find']);
  assert.deepEqual(names(shotsFor(N({ burst: .7 }), N())), ['snow-spray']);
  assert.deepEqual(names(shotsFor(N({ foot: true, moving: true, stride: 4 }), N({ foot: true, moving: true, stride: 3 }))), ['step']);
  assert.deepEqual(shotsFor(N({ finds: 5 }), null), []);
});
test('every sound file is there and small', () => {
  const dir = new URL('../../assets/audio/sfx/', import.meta.url);
  for (const n of [...Object.keys(LOOPS), 'magic-lift', 'magic-clouds', 'magic-land', 'magic-find', 'howl-far', ...[1, 2, 3, 4, 5].map(i => 'step-' + i), ...[1, 2, 3].map(i => 'snow-spray-' + i)]) {
    const f = new URL(n + '.mp3', dir); assert.ok(existsSync(f), n); assert.ok(statSync(f).size < 260000, n);
  }
});
