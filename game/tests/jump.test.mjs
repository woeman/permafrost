import test from 'node:test';
import assert from 'node:assert/strict';
import { h, PLACES } from '../js/land.js';
import { createSleighState, stepSleigh, DT } from '../js/travel.js';

function flatSleigh(speed = 18) {
  const st = createSleighState(4);
  // Start inside the flat Settlement bowl (-160, 480) where h is level (20 m) for clean height measurements
  st.x = PLACES.settlement.x;
  st.z = PLACES.settlement.z;
  st.y = h(st.x, st.z);
  st.yaw = 0; st.dogYaw = 0;
  st.vx = 0; st.vz = speed; st.speed = speed;
  st.grounded = true;
  return st;
}

test('Part 2: tap Space hops ~1.2 m high on the sleigh', () => {
  const st = flatSleigh(18);
  // Hold Space for 2 ticks (0.033 s tap), then release!
  for (let i = 0; i < 2; i++) stepSleigh(st, { throttle: 1, steer: 0, jump: true }, [], DT);
  let maxH = 0;
  for (let i = 0; i < 120; i++) {
    stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
    maxH = Math.max(maxH, st.y - h(st.x, st.z));
    if (i > 5 && st.grounded) break;
  }
  assert.ok(maxH >= 0.95 && maxH <= 1.55, `Expected hop ~1.2 m, got ${maxH.toFixed(2)} m`);
});

test('Part 2: holding Space for 0.6 s crouches team and leaps ~3.0 m high', () => {
  const st = flatSleigh(18);
  let maxCrouch = 0;
  for (let i = 0; i < 36; i++) { // 0.6 s hold
    stepSleigh(st, { throttle: 1, steer: 0, jump: true }, [], DT);
    maxCrouch = Math.max(maxCrouch, st.crouch);
  }
  assert.ok(maxCrouch > 0.85, `Expected full team crouch, got ${maxCrouch.toFixed(2)}`);
  let maxH = 0;
  for (let i = 0; i < 180; i++) {
    stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
    maxH = Math.max(maxH, st.y - h(st.x, st.z));
    if (i > 5 && st.grounded) break;
  }
  assert.ok(maxH >= 2.65 && maxH <= 3.45, `Expected leap ~3.0 m, got ${maxH.toFixed(2)} m`);
});

test('Part 2: no double jump in the air', () => {
  const st = flatSleigh(18);
  stepSleigh(st, { throttle: 1, steer: 0, jump: true }, [], DT);
  stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
  assert.equal(st.grounded, false);
  // Wait until apex/falling, then press & release Space repeatedly in midair
  for (let i = 0; i < 20; i++) stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
  const vyBefore = st.vy;
  stepSleigh(st, { throttle: 1, steer: 0, jump: true }, [], DT);
  stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
  assert.ok(st.vy < vyBefore, `Double jump occurred in air! vy went ${vyBefore} -> ${st.vy}`);
});

test('Part 2: pre-landing jump buffer (0.12 s) and post-edge coyote time (0.10 s) both work', () => {
  // 1) Pre-landing buffer: tap Space ~0.08 s before touching snow -> hops immediately on touchdown!
  const st = flatSleigh(18);
  st.grounded = false;
  st.jumpedThisAir = true;
  st.coyoteTime = 0;
  st.y = h(st.x, st.z) + 0.35;
  st.vy = -4.5; // ~0.075 s to ground
  stepSleigh(st, { throttle: 1, steer: 0, jump: true }, [], DT);
  let rejumped = false;
  for (let i = 0; i < 25; i++) {
    stepSleigh(st, { throttle: 1, steer: 0, jump: false }, [], DT);
    if (st.vy > 4.0) { rejumped = true; break; }
  }
  assert.equal(rejumped, true, 'Expected buffered pre-landing press to trigger hop on touchdown');

  // 2) Coyote time: leave ground without jumping, press Space 0.06 s later -> still jumps!
  const st2 = flatSleigh(18);
  st2.grounded = false;
  st2.jumpedThisAir = false;
  st2.coyoteTime = 0.10;
  st2.y = h(st2.x, st2.z) + 0.1;
  st2.vy = -0.5;
  for (let i = 0; i < 3; i++) stepSleigh(st2, { throttle: 1, steer: 0, jump: false }, [], DT); // 0.05 s
  stepSleigh(st2, { throttle: 1, steer: 0, jump: true }, [], DT);
  assert.ok(st2.vy > 4.5, `Expected coyote jump, got vy=${st2.vy.toFixed(2)}`);
});

test('Part 2: stopping distance on S matches the old Space brake within 5%', () => {
  function stopDist(useS) {
    const st = flatSleigh(24);
    const startZ = st.z;
    for (let i = 0; i < 300; i++) {
      stepSleigh(st, useS ? { throttle: -1, steer: 0 } : { throttle: 0, steer: 0, brake: true }, [], DT);
      if (st.speed < 0.25) break;
    }
    return st.z - startZ;
  }
  const distOldSpace = stopDist(false);
  const distNewS = stopDist(true);
  const diffPct = Math.abs(distNewS - distOldSpace) / Math.max(0.01, distOldSpace);
  assert.ok(diffPct <= 0.05, `S brake (${distNewS.toFixed(2)} m) differed ${(diffPct * 100).toFixed(1)}% from old Space brake (${distOldSpace.toFixed(2)} m)`);
});
