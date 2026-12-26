// Watch me play: the film is complete, and the hands really can drive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, STYLES, pickStyle, settle } from '../watch/film.js';
import { createHands, line } from '../watch/hands.js';
import { WATCH } from '../watch/guard.js';
import { canPlaceBuilding } from '../js/town.js';
import { ROUTES, buildRunTrees, runX } from '../js/land.js';
import { createSleighState, stepPlayer, DT } from '../js/travel.js';

test('normal play never switches watch mode on', () => assert.equal(WATCH, null));

test('every style is made of real chapters, and every chapter can stand alone', () => {
  assert.ok(Object.keys(STYLES).length >= 3);
  for (const [id, style] of Object.entries(STYLES)) {
    assert.ok(style.title && style.chapters.length, id);
    for (const c of style.chapters) assert.ok(CHAPTERS[c], `${id} asks for ${c}`);
  }
  for (const [id, ch] of Object.entries(CHAPTERS)) {
    assert.equal(typeof ch.set, 'function', id);
    assert.equal(typeof ch.play, 'function', id);
    assert.ok(ch.secs > 5 && ch.secs < 240, `${id} says how long it is`);
    assert.ok(ch.title.split(' ').length <= 5, `${id} has a short title`);
    if (ch.after) assert.ok(CHAPTERS[ch.after], `${id} follows a real chapter`);
  }
});

test('the long cut is a marathon: 15 to 30 minutes', () => {
  const secs = STYLES.long.chapters.reduce((sum, id) => sum + CHAPTERS[id].secs, 0);
  assert.ok(secs >= 900 && secs <= 1800, `${secs} s`);
});

test('an unknown style still plays something', () => {
  assert.ok(STYLES[pickStyle('nope', () => 0.4)]);
  assert.equal(pickStyle('fast', () => 0), 'fast');
});

test('the nine buildings stand where the game allows', () => {
  const rules = { settlement: { buildings: [] } };
  settle(rules, 9);
  const list = rules.settlement.buildings;
  assert.equal(list.length, 9);
  list.forEach((b, i) => assert.ok(canPlaceBuilding(b.x, b.z, b.model, list.slice(0, i)), b.id));
});

test('the hands drive the whole Long Run by the game’s own rules, without tipping', () => {
  const player = createSleighState(4), trees = buildRunTrees(), touch = {}, held = new Set();
  Object.assign(touch, { steer: 0, throttle: 0 });
  const hands = createHands({ player, held, touch, world: { trees } }, () => 0.5);
  const drive = hands.follow(line(ROUTES.longRun), { pace: 27, stop: true, end: 6 });
  let tips = 0, was = 0;
  for (let i = 0; i < 60 * 120; i++) {
    if (drive.next().done) break;
    hands.step(DT);
    stepPlayer(player, { throttle: touch.throttle, steer: touch.steer, brake: touch.brake, burst: touch.burst, jump: touch.jump }, trees, DT, []);
    if (player.tipped > 0 && was <= 0) tips++;
    was = player.tipped;
  }
  assert.equal(tips, 0);
  assert.ok(player.z > 870, `stopped at z = ${player.z.toFixed(0)}`);
  assert.ok(Math.abs(player.x - runX(player.z)) < 12);
});
