// Part 7 tests: One wind for ground & sky, every Wind River enterable & leavable,
// cloud-top Space bounce, and 3 minutes of random flying never gets stuck.

import test from 'node:test';
import assert from 'node:assert/strict';
import { windAt, WIND_RIVERS, SKY_CLOUDS, sampleRiver, cloudSurfaceAt } from '../js/wind.js';
import { createSleighState, startFlying, stepPlayer, FLY_CFG, DT } from '../js/travel.js';
import { h, PLACES, CLOUD_DECK } from '../js/land.js';

test('Part 7: ground and sky use the exact same unified windAt field', () => {
  const spots = [
    [0, 120],
    [PLACES.kettleLake.x, PLACES.kettleLake.z],
    [PLACES.settlement.x, PLACES.settlement.z],
    [PLACES.tallyWoods.x, PLACES.tallyWoods.z],
  ];
  for (const [x, z] of spots) {
    const wGnd = windAt(x, h(x, z) + 2, z, 12.5);
    // Sample sky well outside any Wind River (y = 220) to verify shared prevailing wind direction
    const wSky = windAt(x, 220, z, 12.5);
    assert.ok(Number.isFinite(wGnd.speed) && wGnd.speed > 4, 'ground wind finite & blowing');
    assert.ok(Number.isFinite(wSky.speed) && wSky.speed >= wGnd.speed, 'sky wind coherent and >= ground speed');
    // Prevailing wind direction matches identically between ground and open sky!
    let angDiff = Math.abs(wSky.dir - wGnd.dir);
    if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;
    assert.ok(angDiff < 0.02, `Ground dir ${wGnd.dir} and open-sky dir ${wSky.dir} diverged by ${angDiff}`);
  }
});

test('Part 7: all 6 Wind Rivers (including city & settlement currents) can be entered up to ~75 m/s and cleanly left', () => {
  assert.ok(WIND_RIVERS.length >= 5 && WIND_RIVERS.length <= 7, `Expected 5-7 rivers, got ${WIND_RIVERS.length}`);

  // Confirm one river passes near Sky City and one passes high above Your Settlement!
  let minCityD = Infinity, minSettleD = Infinity;
  for (const rv of WIND_RIVERS) {
    for (let i = 0; i < 64; i++) {
      const p = sampleRiver(rv, i / 64);
      minCityD = Math.min(minCityD, Math.hypot(p.x - CLOUD_DECK.cityX, p.z - CLOUD_DECK.cityZ));
      minSettleD = Math.min(minSettleD, Math.hypot(p.x - PLACES.settlement.x, p.z - PLACES.settlement.z));
    }
  }
  assert.ok(minCityD < 70, `A Wind River must lead back toward the Sky City (minD=${minCityD.toFixed(1)})`);
  assert.ok(minSettleD < 60, `A Wind River must pass high above Your Settlement (minD=${minSettleD.toFixed(1)})`);

  for (const rv of WIND_RIVERS) {
    const pt = sampleRiver(rv, 0.25);
    const st = createSleighState(4);
    startFlying(st, { x: pt.x, y: pt.y, z: pt.z, yaw: Math.atan2(pt.tx, pt.tz) });

    // Ride the river for 3 seconds -> accelerates cleanly into river speed (> 62 m/s, <= 75 m/s)!
    let sawRiver = false;
    let peakSpd = 0;
    for (let i = 0; i < 60 * 3; i++) {
      stepPlayer(st, { throttle: 0, steer: 0, brake: false, jump: false, burst: false }, [], DT);
      if (st.inRiver === rv.id) sawRiver = true;
      peakSpd = Math.max(peakSpd, st.speed);
    }
    assert.equal(sawRiver, true, `Failed to enter Wind River ${rv.id}`);
    assert.ok(peakSpd >= 62 && peakSpd <= FLY_CFG.riverMaxSpeed + 0.05,
      `River ${rv.id} expected 62..75 m/s, got ${peakSpd.toFixed(2)}`);

    // Steer hard left out of the river -> cleanly exits within 3 seconds!
    let left = false;
    for (let i = 0; i < 60 * 3; i++) {
      stepPlayer(st, { throttle: 0, steer: 1.0, brake: false, jump: false, burst: false }, [], DT);
      if (st.inRiver !== rv.id) { left = true; break; }
    }
    assert.equal(left, true, `Failed to leave Wind River ${rv.id}`);
  }
});

test('Part 7: Space while skimming cloud tops bounces the team in a long, slow leap', () => {
  const shelf = SKY_CLOUDS.find(c => c.kind === 'shelf');
  const cs = cloudSurfaceAt(shelf.x, shelf.y + shelf.ry + 3.0, shelf.z);
  assert.equal(cs.skimming, true, 'Point above cloud shelf should register as skimming');

  const st = createSleighState(4);
  startFlying(st, { x: shelf.x, y: shelf.y + shelf.ry + 3.0, z: shelf.z, yaw: 0 });
  const startY = st.y;
  let peakY = startY;
  // Press Space on frame 1 while skimming -> long buoyant bounce!
  for (let i = 0; i < 60 * 2.5; i++) {
    stepPlayer(st, { throttle: 0, steer: 0, jump: i < 4, brake: i < 4, burst: false }, [], DT);
    peakY = Math.max(peakY, st.y);
  }
  const rise = peakY - startY;
  assert.ok(rise > 12, `Cloud-top Space bounce should launch a long slow leap (> 12 m), got ${rise.toFixed(2)} m`);
});

test('Part 7: 3 minutes of random deterministic flying never crashes, stalls, or gets stuck', () => {
  const st = createSleighState(4);
  startFlying(st, { x: -40, y: 332, z: 520, yaw: 0.3 });

  let seed = 0x1337c0de;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0xffffffff; };

  let steer = 0, throttle = 0, burst = false, jump = false, brake = false;
  let stuckTicks = 0;
  let lastCheckX = st.x, lastCheckZ = st.z;

  for (let tick = 0; tick < 60 * 180; tick++) {
    if (tick % 45 === 0) {
      steer = (rand() - 0.5) * 2;
      throttle = (rand() - 0.5) * 2;
      burst = rand() > 0.55;
      jump = rand() > 0.7;
      brake = rand() > 0.8;
    }
    stepPlayer(st, { throttle, steer, burst, jump, brake }, [], DT);
    assert.ok(Number.isFinite(st.x) && Number.isFinite(st.y) && Number.isFinite(st.z), `NaN at tick ${tick}`);
    assert.ok(st.y >= h(st.x, st.z) + FLY_CFG.floorCushion - 0.1, `Crashed below snow cushion at tick ${tick}`);
    assert.ok(st.speed >= FLY_CFG.minSpeed - 0.1 && st.speed <= FLY_CFG.riverMaxSpeed + 0.1,
      `Flight speed out of bounds at tick ${tick}: ${st.speed}`);

    if (tick % 60 === 59) {
      const moved = Math.hypot(st.x - lastCheckX, st.z - lastCheckZ);
      if (moved < 5.0) stuckTicks++;
      else stuckTicks = 0;
      lastCheckX = st.x; lastCheckZ = st.z;
      assert.ok(stuckTicks < 3, `Flying got stuck around (${st.x.toFixed(1)}, ${st.y.toFixed(1)}, ${st.z.toFixed(1)})`);
    }
  }
});
