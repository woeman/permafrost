import test from 'node:test';
import assert from 'node:assert/strict';
import { h, runX, PLACES, VALLEY, ROUTES, buildRunTrees, buildRunLamps, buildAllLamps } from '../js/land.js';
import { createSleighState, stepPlayer, swapMode, callDogs, DT } from '../js/travel.js';
import { createAutoState, startAutoTour, buildPlaceRoute, stepAuto } from '../js/auto.js';
import { computeMood, DAY_LENGTH } from '../js/rules.js';

test('heightfield h(x, z) is finite and continuous with no steps (< 0.35 m per 0.25 m) across the entire valley', () => {
  const step = 0.25;
  let maxJump = 0;
  let worst = null;

  // Fine sweep along every route and landmark
  for (const pts of Object.values(ROUTES)) {
    for (const [px, pz] of pts) {
      for (let ox = -18; ox <= 18; ox += 9) {
        const x = px + ox, z = pz;
        const y0 = h(x, z);
        const d = Math.max(Math.abs(h(x + step, z) - y0), Math.abs(h(x, z + step) - y0));
        assert.ok(Number.isFinite(y0));
        if (d > maxJump) { maxJump = d; worst = { x, z, d }; }
      }
    }
  }

  // Dense sweep across the entire 2.4 km x 1.6 km valley grid
  for (let z = VALLEY.zMin; z <= VALLEY.zMax; z += 25) {
    for (let x = VALLEY.xMin; x <= VALLEY.xMax; x += 35) {
      const y0 = h(x, z);
      const yx = h(x + step, z);
      const yz = h(x, z + step);
      assert.ok(Number.isFinite(y0));
      const d = Math.max(Math.abs(yx - y0), Math.abs(yz - y0));
      if (d > maxJump) { maxJump = d; worst = { x, z, d }; }
    }
  }

  assert.ok(maxJump <= 0.35, `height jump ${maxJump.toFixed(4)}m exceeded 0.35m at ${JSON.stringify(worst)}`);
});

test('Long Run descends downhill from Low Pass to Gate and every lit route has lamps every ~13 m', () => {
  const yStart = h(PLACES.lowPass.x, PLACES.lowPass.z);
  const yGate = h(PLACES.gate.x, PLACES.gate.z);
  assert.ok(yStart - yGate > 40);
  assert.ok(Math.abs(runX(900)) < 0.5);

  const runLamps = buildRunLamps();
  assert.ok(runLamps.length >= 65);
  for (let i = 1; i < runLamps.length; i++) assert.equal(runLamps[i].z - runLamps[i - 1].z, 13);

  const allLamps = buildAllLamps();
  assert.ok(allLamps.length >= 240, `expected >= 240 valley lamps, got ${allLamps.length}`);

  // Every route point (except settlement campfire clearing) must lie within 20 m of a lamp post
  for (const pts of Object.values(ROUTES)) {
    for (const [px, pz] of pts) {
      if (Math.hypot(px - PLACES.settlement.x, pz - PLACES.settlement.z) < 18) continue;
      let best = 1e9;
      for (const lp of allLamps) {
        const d = Math.hypot(lp.x - px, lp.z - pz);
        if (d < best) best = d;
      }
      assert.ok(best <= 20, `unlit route gap ${best.toFixed(1)}m at (${px.toFixed(0)}, ${pz.toFixed(0)})`);
    }
  }
});

test('watch-me-play drives cleanly from every major place to every other without falling through', () => {
  const stops = ['lowPass', 'gate', 'bunkerRow', 'tallyWoods', 'settlement', 'kettleLake'];
  const trees = buildRunTrees();
  const st = createSleighState(4);
  const auto = createAutoState();

  for (let i = 0; i < stops.length; i++) {
    const fromId = stops[i];
    const toId = stops[(i + 1) % stops.length];
    const from = PLACES[fromId], to = PLACES[toId];
    st.x = from.x; st.z = from.z; st.y = h(from.x, from.z);
    st.vx = 0; st.vy = 0; st.vz = 0; st.speed = 0; st.grounded = true;
    auto.targetPlace = toId;
    startAutoTour(auto, st, buildPlaceRoute(fromId, toId));

    let reached = false;
    for (let tick = 0; tick < 60 * 110; tick++) {
      const inp = stepAuto(auto, st, trees, DT);
      stepPlayer(st, inp, trees, DT);
      const gy = h(st.x, st.z);
      assert.ok(st.y >= gy - 0.15, `fell through snow between ${fromId} and ${toId}`);
      if (Math.hypot(st.x - to.x, st.z - to.z) < 34) { reached = true; break; }
    }
    assert.ok(reached, `watch-me-play failed to reach ${toId} from ${fromId} (stopped at ${st.x.toFixed(0)},${st.z.toFixed(0)})`);
  }
});

test('skis, walking on foot, calling dogs, and 16-minute day/night/storm cycle work cleanly', () => {
  const st = createSleighState(120);
  assert.equal(st.mode, 'sleigh');
  assert.equal(swapMode(st), 'skis');
  // Ski downhill for 4 seconds
  for (let i = 0; i < 240; i++) stepPlayer(st, { throttle: 1, steer: 0.2, brake: false, burst: false }, [], DT);
  assert.ok(st.speed > 5, `expected skis to build speed, got ${st.speed}`);
  assert.ok(st.y >= h(st.x, st.z) - 0.15);

  // Move away from sleigh, swap to foot, call dogs
  assert.equal(swapMode(st), 'foot');
  assert.equal(callDogs(st), true);
  for (let i = 0; i < 400; i++) stepPlayer(st, { throttle: 0, steer: 0, brake: false, burst: false }, [], DT);
  const dAfter = Math.hypot(st.x - st.sleigh.x, st.z - st.sleigh.z);
  assert.ok(dAfter < 6.0, `dogs should trot to player on C, distance remained ${dAfter.toFixed(1)}m`);

  // 16-minute day cycle + storm ~every 3rd day
  assert.equal(computeMood(100), 'day');
  assert.equal(computeMood(700), 'night');
  let stormDays = 0;
  for (let d = 0; d < 9; d++) {
    if (computeMood(d * DAY_LENGTH + 420) === 'storm') stormDays++;
  }
  assert.ok(stormDays >= 2 && stormDays <= 5, `expected ~3 storms in 9 days, got ${stormDays}`);
});
