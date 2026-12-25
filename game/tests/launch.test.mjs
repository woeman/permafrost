import test from 'node:test';
import assert from 'node:assert/strict';
import { createLaunchState, stepLaunch, LAUNCH_FULL_DUR, LAUNCH_FAST_DUR } from '../js/launch.js';
import { createSleighState, stepPlayer, swapMode, landFromFlight, DT } from '../js/travel.js';
import { h, buildRunTrees, buildSolidObstacles, PLACES } from '../js/land.js';

function runLaunchStep(ls, st, fDown, opts = {}) {
  const res = stepLaunch(ls, st, { fDown, allowed: true, ...opts, dt: DT });
  if (res.swapNow) swapMode(st);
  if (res.active && !res.inBreakAir) stepPlayer(st, res.autoInput, opts.trees || [], DT, opts.obstacles || []);
  else if (!res.active) stepPlayer(st, { throttle: 0.5, steer: 0 }, opts.trees || [], DT, opts.obstacles || []);
  return res;
}

test('Part 4: tap F (< 0.25 s) swaps sleigh and skis on release and never starts launch', () => {
  const ls = createLaunchState();
  const st = createSleighState(4);
  assert.equal(st.mode, 'sleigh');
  // Hold F for 0.12 s (< 0.25 s) -> must NOT swap while held!
  for (let i = 0; i < 7; i++) {
    const r = runLaunchStep(ls, st, true);
    assert.equal(r.swapNow, false);
    assert.equal(st.mode, 'sleigh');
  }
  // Release F -> swaps cleanly to skis on release!
  const rel = runLaunchStep(ls, st, false);
  assert.equal(rel.swapNow, true);
  assert.equal(st.mode, 'skis');
  assert.equal(ls.charge, 0);
});

test('Part 4: holding F completes the 5.5 s build-up into flying, and 3rd launch plays in 3.5 s', () => {
  const ls = createLaunchState();
  const st = createSleighState(4);
  const trees = buildRunTrees();
  const seenBeats = new Set();
  let launchedAt = null;
  for (let i = 0; i < 60 * 7; i++) {
    const r = runLaunchStep(ls, st, true, { trees });
    if (ls.beat !== 'none') seenBeats.add(ls.beat);
    if (r.launchNow) { launchedAt = i * DT; break; }
  }
  assert.equal(st.mode, 'flying');
  assert.ok(launchedAt >= 5.4 && launchedAt <= 6.0, `Expected ~5.5 s launch, got ${launchedAt?.toFixed(2)} s`);
  for (const b of ['gathering', 'wind', 'frost', 'silence', 'change', 'break']) {
    assert.ok(seenBeats.has(b), `Missing beat ${b}`);
  }

  // Landing in valley returns directly to husky sleigh with dogs waiting!
  landFromFlight(st);
  assert.equal(st.mode, 'sleigh');
  assert.equal(st.dogs.length, 6);

  // 3rd launch (launchCount = 2) plays the same beats in 3.5 s (never skipping antler shadows!)
  ls.launchCount = 2;
  let fastAt = null;
  let sawShadows = false;
  for (let i = 0; i < 60 * 5; i++) {
    const r = runLaunchStep(ls, st, true, { trees });
    if (ls.antlerShadowAmt > 0.5) sawShadows = true;
    if (r.launchNow) { fastAt = i * DT; break; }
  }
  assert.equal(st.mode, 'flying');
  assert.equal(sawShadows, true, '3rd launch must never skip antler shadows');
  assert.ok(fastAt >= 3.4 && fastAt <= 4.1, `Expected ~3.5 s 3rd launch, got ${fastAt?.toFixed(2)} s`);
});

test('Part 4: early release at 1 s, 2 s, and 3.5 s unwinds in 0.6 s with no loss of speed', () => {
  for (const releaseAt of [1.0, 2.0, 3.5]) {
    const ls = createLaunchState();
    const st = createSleighState(4);
    st.speed = 20; st.vz = 20;
    const ticks = Math.round(releaseAt * 60);
    for (let i = 0; i < ticks; i++) runLaunchStep(ls, st, true);
    assert.ok(ls.charge > 0.1, `Expected positive charge at ${releaseAt} s`);
    const speedAtRelease = st.speed;

    // Release F and let unwind for 0.65 s
    for (let i = 0; i < 42; i++) runLaunchStep(ls, st, false);
    assert.equal(st.mode, 'sleigh', `Should not launch on release at ${releaseAt} s`);
    assert.equal(ls.phase, 'idle', `Should finish unwinding within 0.65 s from ${releaseAt} s`);
    assert.equal(ls.charge, 0);
    assert.ok(st.speed >= speedAtRelease * 0.78, `Lost speed unwinding from ${releaseAt} s: ${speedAtRelease} -> ${st.speed}`);
  }

  // Releasing AFTER the change (4.2 s) finishes by itself!
  const ls = createLaunchState();
  const st = createSleighState(4);
  for (let i = 0; i < Math.round(4.2 * 60); i++) runLaunchStep(ls, st, true);
  assert.equal(ls.phase, 'committed');
  let finishedSelf = false;
  for (let i = 0; i < 60 * 3; i++) {
    const r = runLaunchStep(ls, st, false);
    if (r.launchNow) { finishedSelf = true; break; }
  }
  assert.equal(finishedSelf, true, 'After the change (4.0 s), launch must finish by itself');
  assert.equal(st.mode, 'flying');
});

test('Part 4: launch works from foot, from skis, and from right beside a cabin without hitting anything', () => {
  const obstacles = buildSolidObstacles([{ stepIndex: 0, id: 'cabin1', model: 'cabin', x: -160, z: 492, ry: 0 }]);
  const trees = buildRunTrees();

  for (const startMode of ['foot', 'skis', 'cabin']) {
    const ls = createLaunchState();
    const st = createSleighState(4);
    if (startMode === 'cabin') {
      st.mode = 'sleigh';
      st.x = -160; st.z = 483; st.y = h(st.x, st.z); st.yaw = 0; st.dogYaw = 0; // aimed straight at the cabin!
    } else {
      st.mode = startMode;
      st.x = PLACES.settlement.x; st.z = PLACES.settlement.z; st.y = h(st.x, st.z);
      st.vx = 0; st.vz = startMode === 'skis' ? 12 : 3.2; st.speed = st.vz;
    }

    let launched = false;
    for (let i = 0; i < 60 * 8; i++) {
      const r = runLaunchStep(ls, st, true, { trees, obstacles });
      assert.equal(st.tipped, 0, `${startMode} launch tipped over!`);
      if (startMode === 'cabin' && !r.inBreakAir) {
        const dCab = Math.hypot(st.x - -160, st.z - 492);
        assert.ok(dCab >= 2.65 + 1.35, `Cabin launch collided with cabin: d=${dCab.toFixed(2)}`);
      }
      if (r.launchNow) { launched = true; break; }
    }
    assert.equal(launched, true, `Failed to launch from ${startMode}`);
    assert.equal(st.mode, 'flying');
  }
});

test('Part 6: wake reaches 1 in the sky and falls back to 0 over 3 seconds after landing in the valley', () => {
  const st = createSleighState(4);
  const ls = createLaunchState();
  for (let i = 0; i < Math.ceil(6.0 / DT); i++) {
    stepLaunch(ls, st, { fDown: true, allowed: true, dt: DT });
    if (st.mode === 'flying') break;
  }
  assert.equal(st.mode, 'flying');
  assert.equal(ls.wake, 1, 'Wake should be 1.0 while flying in the sky');
  // Land back in the valley
  st.mode = 'sleigh';
  st.y = h(st.x, st.z);
  st.grounded = true;
  for (let i = 0; i < Math.round(1.5 / DT); i++) {
    stepLaunch(ls, st, { fDown: false, allowed: true, dt: DT });
  }
  assert.ok(ls.wake > 0.38 && ls.wake < 0.62, `Wake at 1.5 s after landing should be ~0.5, got ${ls.wake}`);
  for (let i = 0; i < Math.round(1.6 / DT); i++) {
    stepLaunch(ls, st, { fDown: false, allowed: true, dt: DT });
  }
  assert.equal(ls.wake, 0, `Wake should return to exactly 0 over 3 s after landing, got ${ls.wake}`);
});
